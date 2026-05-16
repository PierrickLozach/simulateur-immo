const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/tmp/uploads';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function parseMultipart(event) {
  const contentType = event.headers['content-type'] || event.headers['Content-Type'] || '';
  const boundaryMatch = contentType.match(/boundary=(.+)/);
  if (!boundaryMatch) return null;

  const boundary = boundaryMatch[1];
  const body = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64')
    : Buffer.from(event.body);

  const parts = [];
  const boundaryBuffer = Buffer.from(`--${boundary}`);
  let start = body.indexOf(boundaryBuffer) + boundaryBuffer.length;

  while (start < body.length) {
    const end = body.indexOf(boundaryBuffer, start);
    if (end === -1) break;

    const part = body.slice(start, end);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd === -1) {
      start = end + boundaryBuffer.length;
      continue;
    }

    const headers = part.slice(0, headerEnd).toString();
    const content = part.slice(headerEnd + 4, part.length - 2); // Remove trailing \r\n

    const nameMatch = headers.match(/name="([^"]+)"/);
    const filenameMatch = headers.match(/filename="([^"]+)"/);
    const contentTypeMatch = headers.match(/Content-Type:\s*([^\r\n]+)/i);

    if (nameMatch) {
      parts.push({
        name: nameMatch[1],
        filename: filenameMatch ? filenameMatch[1] : null,
        contentType: contentTypeMatch ? contentTypeMatch[1] : null,
        data: content,
      });
    }

    start = end + boundaryBuffer.length;
  }

  return parts;
}

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const { visitId } = event.pathParameters || {};
    if (!visitId) {
      return badRequest('Visit ID is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: { project: true },
    });

    if (!visit || visit.project.userId !== user.id) {
      return notFound('Visit not found');
    }

    const parts = parseMultipart(event);
    if (!parts || parts.length === 0) {
      return badRequest('No file uploaded');
    }

    const filePart = parts.find(p => p.filename);
    if (!filePart) {
      return badRequest('No file found in upload');
    }

    const captionPart = parts.find(p => p.name === 'caption');
    const caption = captionPart ? captionPart.data.toString() : null;

    // Generate unique filename
    const ext = path.extname(filePart.filename).toLowerCase();
    const filename = `${uuidv4()}${ext}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    // Save file
    fs.writeFileSync(filepath, filePart.data);

    // Get current max sort order
    const maxSort = await prisma.visitPhoto.aggregate({
      where: { visitId },
      _max: { sortOrder: true },
    });

    const photo = await prisma.visitPhoto.create({
      data: {
        visitId,
        filename,
        originalName: filePart.filename,
        mimeType: filePart.contentType || 'application/octet-stream',
        size: filePart.data.length,
        path: filepath,
        caption,
        sortOrder: (maxSort._max.sortOrder || 0) + 1,
      },
    });

    return success({ photo }, 201);
  } catch (error) {
    console.error('Error uploading photo:', error);
    return serverError('Failed to upload photo');
  }
}

module.exports = { main: handler };
