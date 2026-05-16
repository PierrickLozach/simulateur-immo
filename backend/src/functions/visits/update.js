const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const { id } = event.pathParameters || {};
    if (!id) {
      return badRequest('Visit ID is required');
    }

    const body = JSON.parse(event.body || '{}');

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const existing = await prisma.visit.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!existing || existing.project.userId !== user.id) {
      return notFound('Visit not found');
    }

    const updateData = {};
    const fields = [
      'address', 'listingReference', 'contactName', 'contactPhone',
      'propertyType', 'verdictDecision', 'verdictOfferFrom',
      'verdictWorksBudget', 'verdictBlockers', 'verdictStrengths',
    ];
    const numberFields = [
      'askingPrice', 'charges', 'livingArea', 'potentialSleeps',
      'ratingProfitability', 'ratingAppeal', 'ratingWorkRisk',
    ];
    const jsonFields = [
      'section1Environment', 'section2Structure', 'section3Comfort',
      'section4Heating', 'section5Electrical', 'section6Kitchen',
      'section7Works', 'section8Questions',
    ];

    fields.forEach(f => {
      if (body[f] !== undefined) updateData[f] = body[f] || null;
    });
    numberFields.forEach(f => {
      if (body[f] !== undefined) updateData[f] = body[f] ?? null;
    });
    jsonFields.forEach(f => {
      if (body[f] !== undefined) updateData[f] = body[f] || null;
    });
    if (body.visitDate !== undefined) {
      updateData.visitDate = body.visitDate ? new Date(body.visitDate) : null;
    }

    const visit = await prisma.visit.update({
      where: { id },
      data: updateData,
    });

    return success({ visit });
  } catch (error) {
    console.error('Error updating visit:', error);
    return serverError('Failed to update visit');
  }
}

module.exports = { main: handler };
