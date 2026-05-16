const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const body = JSON.parse(event.body || '{}');
    const { projectId, address, ...visitData } = body;

    if (!projectId) {
      return badRequest('Project ID is required');
    }
    if (!address?.trim()) {
      return badRequest('Address is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    // Verify project ownership
    const project = await prisma.visitProject.findFirst({
      where: { id: projectId, userId: user.id },
    });

    if (!project) {
      return notFound('Project not found');
    }

    const visit = await prisma.visit.create({
      data: {
        projectId,
        address: address.trim(),
        visitDate: visitData.visitDate ? new Date(visitData.visitDate) : null,
        listingReference: visitData.listingReference || null,
        askingPrice: visitData.askingPrice || null,
        charges: visitData.charges || null,
        contactName: visitData.contactName || null,
        contactPhone: visitData.contactPhone || null,
        propertyType: visitData.propertyType || null,
        livingArea: visitData.livingArea || null,
        potentialSleeps: visitData.potentialSleeps || null,
        ratingProfitability: visitData.ratingProfitability || null,
        ratingAppeal: visitData.ratingAppeal || null,
        ratingWorkRisk: visitData.ratingWorkRisk || null,
        section1Environment: visitData.section1Environment || null,
        section2Structure: visitData.section2Structure || null,
        section3Comfort: visitData.section3Comfort || null,
        section4Heating: visitData.section4Heating || null,
        section5Electrical: visitData.section5Electrical || null,
        section6Kitchen: visitData.section6Kitchen || null,
        section7Works: visitData.section7Works || null,
        section8Questions: visitData.section8Questions || null,
        verdictDecision: visitData.verdictDecision || null,
        verdictOfferFrom: visitData.verdictOfferFrom || null,
        verdictWorksBudget: visitData.verdictWorksBudget || null,
        verdictBlockers: visitData.verdictBlockers || null,
        verdictStrengths: visitData.verdictStrengths || null,
      },
    });

    return success({ visit }, 201);
  } catch (error) {
    console.error('Error creating visit:', error);
    return serverError('Failed to create visit');
  }
}

module.exports = { main: handler };
