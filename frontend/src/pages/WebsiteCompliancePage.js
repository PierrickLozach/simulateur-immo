import { Helmet } from 'react-helmet-async';
import {
  Box,
  Divider,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import LegalLayout from '../components/Legal/LegalLayout';

function Section({ title, children, id }) {
  return (
    <>
      <Typography id={id} variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {title}
      </Typography>
      {children}
    </>
  );
}

function BulletList({ items }) {
  return (
    <List sx={{ py: 0.5, mb: 0.8 }}>
      {items.map((item) => (
        <ListItem key={item} disableGutters sx={{ py: 0.2 }}>
          <ListItemText primaryTypographyProps={{ variant: 'body1' }} primary={item} />
        </ListItem>
      ))}
    </List>
  );
}

export default function WebsiteCompliancePage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  const pageTitle = isFr ? 'Exigences de conformité web (2026)' : 'Website Compliance Requirements (2026)';
  const pageDescription = isFr
    ? 'Guide pratique des exigences de conformité web en 2026: confidentialité, consentement cookies, accessibilité, sécurité et obligations juridiques.'
    : 'Practical guide to website compliance requirements in 2026: privacy, cookie consent, accessibility, security, and legal disclosures.';

  return (
    <LegalLayout title={pageTitle} lastUpdated={isFr ? '16 février 2026' : 'February 16, 2026'}>
      <Helmet>
        <title>{pageTitle} - {t('common.appName')}</title>
        <meta name="description" content={pageDescription} />
      </Helmet>

      <Typography variant="body1" paragraph>
        {isFr
          ? 'Dans le paysage numérique actuel, la conformité web n’est plus optionnelle. Elle est essentielle pour exploiter une présence en ligne fiable, conforme aux exigences juridiques, éthiques et techniques.'
          : 'In today’s digital landscape, website compliance is no longer optional. It is essential to running a trusted online presence that aligns with legal, ethical, and technical requirements.'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Ce guide 2026 présente les obligations de base et des actions concrètes pour aligner votre site avec les attentes de votre marché.'
          : 'This 2026 guide outlines core requirements and actionable steps to align your website with modern compliance expectations.'}
      </Typography>
      <Typography variant="body2" color="text.secondary" paragraph>
        {isFr
          ? 'Avertissement: ce contenu est informatif et ne constitue pas un avis juridique.'
          : 'Disclaimer: this content is informational and does not constitute legal advice.'}
      </Typography>

      <Section title={isFr ? 'Qu’est-ce que la conformité web ?' : 'What Is Website Compliance?'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'La conformité web consiste à respecter les lois, normes et règlements applicables à votre site. Elle couvre généralement:'
            : 'Website compliance is the practice of ensuring your site follows applicable laws, standards, and regulations. It usually includes:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Confidentialité: respect des exigences comme GDPR, CCPA et CalOPPA pour protéger les données personnelles.',
                'Accessibilité: respect de l’ADA, de la Section 508 et des WCAG pour inclure les utilisateurs en situation de handicap.',
                'Transparence: informations claires sur les pratiques de données et gestion du consentement cookies.',
                'Sécurité: mesures de protection contre les fuites, la fraude et les accès non autorisés.',
              ]
            : [
                'Privacy: meeting requirements such as GDPR, CCPA, and CalOPPA for personal data protection.',
                'Accessibility: supporting inclusive access under ADA, Section 508, and WCAG expectations.',
                'Transparency: clear disclosures and valid cookie consent mechanisms.',
                'Security: controls to prevent breaches, fraud, and unauthorized access.',
              ]}
        />
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Une non-conformité peut entraîner des pénalités financières, des risques réputationnels et des restrictions de marché.'
            : 'Non-compliance can result in financial penalties, reputational harm, and reduced market access.'}
        </Typography>
      </Section>

      <Section title={isFr ? '1. Politique de confidentialité' : '1. Privacy Policy'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Une politique de confidentialité documente de façon transparente la collecte, l’usage et le partage des données.'
            : 'A privacy policy documents how user data is collected, used, and shared in a transparent way.'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr ? 'Elle doit notamment préciser:' : 'It should clearly include:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Les types de données collectées (cookies, IP, données de paiement, etc.).',
                'La finalité du traitement (analytique, marketing, prestation du service, sécurité).',
                'Les partages avec des tiers (outils analytics, CRM, réseaux sociaux, prestataires).',
                'Les droits utilisateur (accès, correction, suppression, portabilité, opposition).',
              ]
            : [
                'What data is collected (cookies, IP addresses, payment data, etc.).',
                'Why data is used (analytics, marketing, service delivery, security).',
                'Which third parties receive data (analytics, CRM, social, vendors).',
                'How users can exercise rights (access, delete, correct, port, object).',
              ]}
        />
      </Section>

      <Section title={isFr ? '2. Consentement cookies' : '2. Cookie Consent'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Les cookies nécessitent une information claire et, selon les juridictions, un consentement préalable.'
            : 'Cookie usage requires transparent disclosure and, in many jurisdictions, prior consent.'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr ? 'Actions recommandées:' : 'Recommended implementation steps:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Bannière de consentement claire avec acceptation/refus.',
                'Description explicite des catégories de cookies.',
                'Préférences granulaires (essentiels, analytics, marketing, etc.).',
                'Option simple pour retirer le consentement à tout moment.',
              ]
            : [
                'Display a clear consent banner with accept/reject options.',
                'Disclose cookie categories and purposes in plain language.',
                'Offer granular choices (essential, analytics, marketing, etc.).',
                'Provide an easy way to withdraw consent later.',
              ]}
        />
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Une CMP (Consent Management Platform) peut automatiser la collecte des consentements, la traçabilité d’audit et la conformité multi-régions.'
            : 'A Consent Management Platform (CMP) can automate consent collection, audit trails, and region-specific enforcement.'}
        </Typography>
      </Section>

      <Section title={isFr ? '3. Accessibilité du site' : '3. Website Accessibility'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'L’accessibilité garantit un accès équitable et limite le risque juridique (ADA, Section 508, WCAG).'
            : 'Accessibility ensures inclusive experiences and reduces legal risk under ADA, Section 508, and WCAG.'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr ? 'Points techniques essentiels:' : 'Core accessibility requirements include:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Compatibilité avec les technologies d’assistance (lecteurs d’écran, zoom).',
                'Contraste de couleur suffisant (minimum WCAG recommandé).',
                'Navigation clavier complète, sans dépendance à la souris.',
                'Textes alternatifs descriptifs pour les images pertinentes.',
              ]
            : [
                'Compatibility with assistive technologies (screen readers, magnifiers).',
                'Sufficient color contrast according to WCAG guidance.',
                'Full keyboard navigation without mouse-only interactions.',
                'Descriptive alt text for meaningful images.',
              ]}
        />
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Démarrez par un audit, corrigez les écarts WCAG, puis intégrez ces exigences dans vos standards design/dev.'
            : 'Start with an accessibility audit, remediate WCAG gaps, and embed accessibility standards into design and development workflows.'}
        </Typography>
      </Section>

      <Section title={isFr ? '4. Sécurité des données' : '4. Data Security'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'La sécurité des données est indispensable pour protéger les informations sensibles et respecter les cadres réglementaires.'
            : 'Strong data security controls are necessary to protect sensitive information and satisfy regulatory expectations.'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr ? 'Bonnes pratiques prioritaires:' : 'Priority security practices:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Chiffrement en transit (HTTPS/TLS) et au repos pour les données critiques.',
                'Contrôles d’accès basés sur les rôles et le principe du moindre privilège.',
                'Plan de réponse aux incidents avec procédure de notification.',
                'Audits de sécurité réguliers pour détecter et corriger les vulnérabilités.',
              ]
            : [
                'Encrypt data in transit (HTTPS/TLS) and at rest where applicable.',
                'Use role-based access controls and least-privilege permissions.',
                'Maintain an incident response plan with notification workflows.',
                'Run regular security audits and vulnerability remediation cycles.',
              ]}
        />
      </Section>

      <Section title={isFr ? '5. Mentions et informations légales' : '5. Legal Disclosures'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Les mentions légales structurent la relation utilisateur et limitent les litiges.'
            : 'Legal disclosures clarify user expectations and reduce business risk.'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr ? 'Le minimum attendu inclut:' : 'Common baseline disclosures include:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Conditions d’utilisation (usage autorisé, responsabilités, limites de responsabilité).',
                'Politique de remboursement/retour pour les activités eCommerce.',
                'Informations de contact (email, téléphone, adresse selon obligations locales).',
              ]
            : [
                'Terms of service (acceptable use, responsibilities, liability limits).',
                'Refund/return policy for eCommerce and paid services.',
                'Clear contact information (email, phone, address as required).',
              ]}
        />
      </Section>

      <Section title={isFr ? '6. Propriété intellectuelle' : '6. Intellectual Property Protection'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Protégez vos contenus et respectez les droits des tiers pour éviter les litiges de copyright.'
            : 'Protect your own content and respect third-party rights to reduce copyright risk.'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Utiliser uniquement des contenus sous licence ou libres de droits.',
                'Afficher des mentions de copyright sur les éléments propriétaires.',
                'Surveiller les usages non autorisés de vos contenus.',
              ]
            : [
                'Use licensed or royalty-free images, videos, and audio.',
                'Add copyright notices for proprietary assets.',
                'Monitor and act on unauthorized reuse of your content.',
              ]}
        />
      </Section>

      <Section title={isFr ? '7. Exigences sectorielles' : '7. Industry-Specific Requirements'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Selon votre secteur, des obligations supplémentaires peuvent s’appliquer:'
            : 'Additional obligations often apply depending on your industry:'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Santé: exigences renforcées sur la confidentialité et la sécurité des données patient.',
                'Finance: obligations de transparence sur les frais, risques et conditions.',
                'eCommerce: information claire sur les prix, descriptions et politiques de retour.',
              ]
            : [
                'Healthcare: stricter controls for patient-data handling and breach processes.',
                'Financial services: clear fee, risk, and disclosure obligations.',
                'eCommerce: transparent pricing, product details, and refund terms.',
              ]}
        />
      </Section>

      <Section title={isFr ? 'Bonnes pratiques de maintien de conformité' : 'Best Practices for Ongoing Compliance'}>
        <Typography variant="h6" fontWeight={600} gutterBottom sx={{ mt: 2 }}>
          {isFr ? '1) Audits réguliers' : '1) Run regular audits'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Évaluer périodiquement confidentialité, sécurité et accessibilité.',
                'Revoir les mécanismes de consentement cookies et les politiques associées.',
              ]
            : [
                'Review privacy, security, and accessibility controls on a recurring schedule.',
                'Revalidate cookie-consent behavior and policy alignment.',
              ]}
        />

        <Typography variant="h6" fontWeight={600} gutterBottom sx={{ mt: 2.2 }}>
          {isFr ? '2) Former les équipes' : '2) Educate your team'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Former les équipes produit, design et engineering aux obligations clés.',
                'Inclure des checklists de conformité dans les processus de livraison.',
              ]
            : [
                'Train product, design, and engineering teams on core regulations.',
                'Embed compliance checklists in delivery and release workflows.',
              ]}
        />

        <Typography variant="h6" fontWeight={600} gutterBottom sx={{ mt: 2.2 }}>
          {isFr ? '3) S’appuyer sur les bons outils' : '3) Use the right tooling'}
        </Typography>
        <BulletList
          items={isFr
            ? [
                'Outils d’audit accessibilité et surveillance continue.',
                'Solutions de sécurité et détection proactive des menaces.',
                'CMP et gestion documentaire des obligations légales.',
              ]
            : [
                'Accessibility testing and monitoring tools.',
                'Security monitoring and proactive threat-detection systems.',
                'CMP and policy governance tooling for auditability.',
              ]}
        />
      </Section>

      <Section title={isFr ? 'Conclusion' : 'Build a Compliant and Trusted Website in 2026'}>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'La conformité web protège vos utilisateurs, réduit les risques juridiques et renforce la confiance. En traitant confidentialité, accessibilité et sécurité comme des fondations produit, vous créez un avantage durable.'
            : 'Website compliance protects users, lowers legal exposure, and strengthens trust. Treating privacy, accessibility, and security as product foundations creates durable business value.'}
        </Typography>
      </Section>

      <Divider sx={{ my: 3.2 }} />

      <Typography variant="h5" fontWeight={600} gutterBottom>
        {isFr ? 'FAQ – Conformité web' : 'FAQs on Website Compliance'}
      </Typography>

      <Box sx={{ mt: 1.4 }}>
        <Typography variant="h6" fontWeight={600} gutterBottom>
          {isFr ? 'Qu’est-ce que la conformité web ?' : 'What is website compliance?'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'C’est l’alignement d’un site avec les normes légales, techniques et éthiques applicables, notamment en confidentialité, accessibilité et sécurité.'
            : 'It is the alignment of a website with applicable legal, technical, and ethical standards, especially around privacy, accessibility, and security.'}
        </Typography>

        <Typography variant="h6" fontWeight={600} gutterBottom>
          {isFr ? 'Quels éléments sont légalement requis ?' : 'What is legally required for a website?'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Le socle inclut généralement une politique de confidentialité, un mécanisme de consentement cookies, des mentions légales (conditions, remboursements) et des mesures d’accessibilité.'
            : 'The typical baseline includes a privacy policy, cookie-consent controls, legal disclosures (terms/refunds), and accessibility measures.'}
        </Typography>

        <Typography variant="h6" fontWeight={600} gutterBottom>
          {isFr ? 'Pourquoi la conformité est-elle importante ?' : 'Why is compliance important?'}
        </Typography>
        <Typography variant="body1" paragraph>
          {isFr
            ? 'Elle réduit le risque de sanctions et de litiges, améliore la confiance utilisateur et favorise une expérience plus inclusive.'
            : 'It lowers the risk of penalties and litigation, improves user trust, and supports a more inclusive user experience.'}
        </Typography>
      </Box>
    </LegalLayout>
  );
}
