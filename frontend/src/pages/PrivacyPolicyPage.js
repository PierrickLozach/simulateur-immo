import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { Typography } from '@mui/material';
import LegalLayout from '../components/Legal/LegalLayout';

export default function PrivacyPolicyPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const legalEmail = String(process.env.REACT_APP_LEGAL_EMAIL || '').trim();
  const configuredLastUpdated = process.env.REACT_APP_LEGAL_LAST_UPDATED
    ? new Date(process.env.REACT_APP_LEGAL_LAST_UPDATED)
    : new Date();
  const lastUpdated = Number.isNaN(configuredLastUpdated.getTime())
    ? (isFr ? 'février 2026' : 'February 2026')
    : configuredLastUpdated.toLocaleDateString(isFr ? 'fr-FR' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  return (
    <LegalLayout title={t('footer.privacyPolicy')} lastUpdated={lastUpdated}>
      <Helmet>
        <title>{t('footer.privacyPolicy')} - {t('common.appName')}</title>
        <meta name="description" content={isFr ? 'Politique de confidentialité de Base SaaS Portal' : 'Privacy Policy for Base SaaS Portal'} />
      </Helmet>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '1. Introduction' : '1. Introduction'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'La présente Politique de confidentialité explique comment Base SaaS Portal ("nous", "notre") collecte, utilise, stocke et protège vos informations personnelles lorsque vous utilisez nos services. Nous nous engageons à protéger votre vie privée conformément au Règlement général sur la protection des données (RGPD) et aux autres lois applicables en matière de protection des données.'
          : 'This Privacy Policy explains how Base SaaS Portal ("we", "us", "our") collects, uses, stores, and protects your personal information when you use our services. We are committed to ensuring that your privacy is protected in accordance with the General Data Protection Regulation (GDPR) and other applicable data protection laws.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '2. Responsable du traitement' : '2. Data Controller'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? `Base SaaS Portal est le responsable du traitement des données personnelles collectées via cette plateforme. ${legalEmail ? `Pour toute question concernant cette politique, contactez-nous à ${legalEmail}.` : 'Pour toute question concernant cette politique, utilisez la page Contact.'}`
          : `Base SaaS Portal is the data controller for the personal data collected through this platform. ${legalEmail ? `For any questions regarding this policy, contact us at ${legalEmail}.` : 'For any questions regarding this policy, use the Contact page.'}`}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '3. Données que nous collectons' : '3. Data We Collect'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr ? 'Nous collectons les types de données personnelles suivants :' : 'We collect the following types of personal data:'}
      </Typography>
      <Typography component="ul" sx={{ pl: 3, mb: 2 }}>
        <li><Typography variant="body1">{isFr ? 'Informations de compte : nom, adresse e-mail, mot de passe (chiffré)' : 'Account information: name, email address, password (encrypted)'}</Typography></li>
        <li><Typography variant="body1">{isFr ? 'Données de profil : préférences, langue, paramètres de thème' : 'Profile data: preferences, language, theme settings'}</Typography></li>
        <li><Typography variant="body1">{isFr ? 'Données de paiement : traitées de façon sécurisée via Paddle/Stripe (nous ne stockons pas les numéros de carte)' : 'Payment data: processed securely through Paddle/Stripe (we do not store card numbers)'}</Typography></li>
        <li><Typography variant="body1">{isFr ? 'Données d’usage : utilisation des fonctionnalités, heures de connexion, adresses IP' : 'Usage data: feature usage, login times, IP addresses'}</Typography></li>
        <li><Typography variant="body1">{isFr ? 'Données de communication : retours, demandes de support' : 'Communication data: feedback, support requests'}</Typography></li>
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '4. Base légale du traitement' : '4. Legal Basis for Processing'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous traitons vos données personnelles sur la base : (a) de votre consentement, (b) de l’exécution d’un contrat, (c) du respect d’obligations légales, et (d) de notre intérêt légitime à fournir et améliorer nos services.'
          : 'We process your personal data based on: (a) your consent, (b) performance of a contract, (c) compliance with legal obligations, and (d) our legitimate interests in providing and improving our services.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '5. Utilisation de vos données' : '5. How We Use Your Data'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Vos données sont utilisées pour : fournir et maintenir notre service, traiter les paiements, envoyer des notifications importantes, améliorer notre plateforme, assurer le support client et respecter les exigences légales.'
          : 'Your data is used to: provide and maintain our service, process payments, send important notifications, improve our platform, provide customer support, and comply with legal requirements.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '6. Conservation des données' : '6. Data Retention'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous conservons vos données personnelles uniquement pendant la durée nécessaire aux finalités pour lesquelles elles ont été collectées, en général jusqu’à 2 ans après la fermeture du compte, sauf obligation légale de conservation plus longue.'
          : 'We retain your personal data only for as long as necessary to fulfill the purposes for which it was collected, typically up to 2 years after account closure, unless a longer retention period is required by law.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '7. Vos droits (RGPD)' : '7. Your Rights (GDPR)'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'En vertu du RGPD, vous disposez des droits suivants : accès, rectification, effacement ("droit à l’oubli"), limitation du traitement, portabilité, opposition et retrait du consentement. Vous pouvez exercer ces droits depuis la section Confidentialité des données de votre compte ou en nous contactant.'
          : 'Under GDPR, you have the right to: access your data, rectify inaccurate data, erase your data ("right to be forgotten"), restrict processing, data portability, object to processing, and withdraw consent. You can exercise these rights through the Data Privacy section of your account settings or by contacting us.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '8. Sécurité des données' : '8. Data Security'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données, notamment le chiffrement en transit (TLS) et au repos (AES-256), des contrôles d’accès, des audits de sécurité réguliers et une infrastructure cloud sécurisée sur AWS.'
          : 'We implement appropriate technical and organizational measures to protect your data, including encryption in transit (TLS) and at rest (AES-256), access controls, regular security audits, and secure cloud infrastructure on AWS.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }} id="cookies">
        {isFr ? '9. Cookies' : '9. Cookies'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous utilisons des cookies essentiels pour l’authentification et les préférences, ainsi que des cookies optionnels pour l’analyse et le marketing (avec votre consentement). Vous pouvez gérer vos préférences de cookies à tout moment via notre bannière de consentement.'
          : 'We use essential cookies for authentication and preferences, and optional cookies for analytics and marketing (with your consent). You can manage cookie preferences at any time through our cookie consent banner.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '10. Services tiers' : '10. Third-Party Services'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous utilisons des services tiers, notamment : Amazon Web Services (infrastructure), Paddle/Stripe (paiements), Amazon Cognito (authentification) et Zendesk (support). Chaque fournisseur dispose de sa propre politique de confidentialité et est conforme au RGPD.'
          : 'We use third-party services including: Amazon Web Services (infrastructure), Paddle/Stripe (payments), Amazon Cognito (authentication), and Zendesk (support). Each provider has their own privacy policy and is GDPR compliant.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '11. Transferts internationaux' : '11. International Transfers'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Vos données sont principalement stockées dans l’Union européenne (région eu-central-1). Tout transfert en dehors de l’UE est encadré par des Clauses Contractuelles Types ou des garanties équivalentes.'
          : 'Your data is primarily stored in the EU (eu-central-1 region). Any transfers outside the EU are protected by Standard Contractual Clauses or equivalent safeguards.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '12. Modifications de cette politique' : '12. Changes to This Policy'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous pouvons mettre à jour cette politique périodiquement. Nous vous informerons des changements significatifs par e-mail ou notification dans l’application. L’utilisation continue du service après ces changements vaut acceptation de la politique mise à jour.'
          : 'We may update this policy periodically. We will notify you of significant changes via email or in-app notification. Continued use of our service after changes constitutes acceptance of the updated policy.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '13. Contact' : '13. Contact Us'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? `Si vous avez des questions sur cette Politique de confidentialité ou souhaitez exercer vos droits, ${legalEmail ? `contactez notre délégué à la protection des données : ${legalEmail}.` : 'contactez-nous via la page Contact.'}`
          : `If you have questions about this Privacy Policy or wish to exercise your data rights, ${legalEmail ? `contact our Data Protection Officer at: ${legalEmail}.` : 'contact us through the Contact page.'}`}
      </Typography>
    </LegalLayout>
  );
}
