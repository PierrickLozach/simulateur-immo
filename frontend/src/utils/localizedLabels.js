const FEATURE_COPY = {
  dashboard_analytics: {
    en: {
      name: 'Dashboard Analytics',
      description: 'Advanced analytics dashboard with charts and insights',
    },
    fr: {
      name: 'Analytique du tableau de bord',
      description: 'Tableau d’analyse avancée avec graphiques et indicateurs',
    },
  },
  api_access: {
    en: {
      name: 'API Access',
      description: 'Programmatic access to the platform via REST API',
    },
    fr: {
      name: 'Accès API',
      description: 'Accès programmatique à la plateforme via API REST',
    },
  },
  team_collaboration: {
    en: {
      name: 'Team Collaboration',
      description: 'Invite team members and collaborate in real-time',
    },
    fr: {
      name: 'Collaboration d’équipe',
      description: 'Invitez des membres et collaborez en temps réel',
    },
  },
  custom_branding: {
    en: {
      name: 'Custom Branding',
      description: 'White-label solution with custom branding options',
    },
    fr: {
      name: 'Marque personnalisée',
      description: 'Solution en marque blanche avec personnalisation visuelle',
    },
  },
  priority_support: {
    en: {
      name: 'Priority Support',
      description: '24/7 priority support with dedicated account manager',
    },
    fr: {
      name: 'Support prioritaire',
      description: 'Support prioritaire 24/7 avec gestionnaire de compte dédié',
    },
  },
  advanced_export: {
    en: {
      name: 'Advanced Export',
      description: 'Export data in multiple formats (CSV, PDF, Excel)',
    },
    fr: {
      name: 'Export avancé',
      description: 'Exportez les données en plusieurs formats (CSV, PDF, Excel)',
    },
  },
  new_feature: {
    en: {
      name: 'New Feature',
      description: 'Reserved launchpad for your next product capability',
    },
    fr: {
      name: 'Nouvelle fonctionnalité',
      description: 'Espace réservé pour votre prochaine capacité produit',
    },
  },
};

const TIER_LABELS = {
  FREE: { en: 'Free', fr: 'Gratuit' },
  PRO: { en: 'Pro', fr: 'Pro' },
  ENTERPRISE: { en: 'Enterprise', fr: 'Entreprise' },
};

const SUBSCRIPTION_STATUS_LABELS = {
  ACTIVE: { en: 'Active', fr: 'Actif' },
  TRIALING: { en: 'Trialing', fr: 'Essai' },
  CANCELED: { en: 'Canceled', fr: 'Annulé' },
  CANCELLED: { en: 'Canceled', fr: 'Annulé' },
  PAST_DUE: { en: 'Past Due', fr: 'En retard' },
  INCOMPLETE: { en: 'Incomplete', fr: 'Incomplet' },
  UNPAID: { en: 'Unpaid', fr: 'Impayé' },
};

const USER_ROLE_LABELS = {
  USER: { en: 'User', fr: 'Utilisateur' },
  ADMIN: { en: 'Admin', fr: 'Admin' },
  SUPER_ADMIN: { en: 'Super Admin', fr: 'Super admin' },
};

const USER_STATUS_LABELS = {
  ACTIVE: { en: 'Active', fr: 'Actif' },
  SUSPENDED: { en: 'Suspended', fr: 'Suspendu' },
  PENDING_DELETION: { en: 'Pending deletion', fr: 'Suppression en attente' },
  DELETED: { en: 'Deleted', fr: 'Supprimé' },
};

const FEEDBACK_STATUS_LABELS = {
  NEW: { en: 'New', fr: 'Nouveau' },
  IN_PROGRESS: { en: 'In Progress', fr: 'En cours' },
  RESOLVED: { en: 'Resolved', fr: 'Résolu' },
  CLOSED: { en: 'Closed', fr: 'Fermé' },
};

const GDPR_REQUEST_TYPE_LABELS = {
  DATA_EXPORT: { en: 'Data export', fr: 'Export de données' },
  DATA_DELETION: { en: 'Data deletion', fr: 'Suppression des données' },
  DATA_RECTIFICATION: { en: 'Data rectification', fr: 'Rectification des données' },
};

const GDPR_REQUEST_STATUS_LABELS = {
  PENDING: { en: 'Pending', fr: 'En attente' },
  PROCESSING: { en: 'Processing', fr: 'En cours' },
  COMPLETED: { en: 'Completed', fr: 'Terminé' },
  FAILED: { en: 'Failed', fr: 'Échoué' },
};

function pickLabel(map, key, isFr, fallback = key) {
  const entry = map[key];
  if (!entry) return fallback;
  return isFr ? entry.fr : entry.en;
}

export function localizeTier(tier, isFr) {
  return pickLabel(TIER_LABELS, tier, isFr, tier);
}

export function localizeSubscriptionStatus(status, isFr) {
  return pickLabel(SUBSCRIPTION_STATUS_LABELS, status, isFr, status);
}

export function localizeUserRole(role, isFr) {
  return pickLabel(USER_ROLE_LABELS, role, isFr, role);
}

export function localizeUserStatus(status, isFr) {
  return pickLabel(USER_STATUS_LABELS, status, isFr, status);
}

export function localizeFeedbackStatus(status, isFr) {
  return pickLabel(FEEDBACK_STATUS_LABELS, status, isFr, status);
}

export function localizeGdprRequestType(type, isFr) {
  return pickLabel(GDPR_REQUEST_TYPE_LABELS, type, isFr, type);
}

export function localizeGdprRequestStatus(status, isFr) {
  return pickLabel(GDPR_REQUEST_STATUS_LABELS, status, isFr, status);
}

export function localizeFeatureCopy(feature, isFr) {
  const key = feature?.key;
  const entry = key ? FEATURE_COPY[key] : null;
  if (!entry) {
    return {
      name: feature?.name || '',
      description: feature?.description || '',
    };
  }

  return isFr ? entry.fr : entry.en;
}
