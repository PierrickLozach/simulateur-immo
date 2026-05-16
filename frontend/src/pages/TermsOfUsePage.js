import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { Typography } from '@mui/material';
import LegalLayout from '../components/Legal/LegalLayout';

export default function TermsOfUsePage() {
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
    <LegalLayout title={t('footer.termsOfUse')} lastUpdated={lastUpdated}>
      <Helmet>
        <title>{t('footer.termsOfUse')} - {t('common.appName')}</title>
        <meta name="description" content={isFr ? 'Conditions d’utilisation de Base SaaS Portal' : 'Terms of Use for Base SaaS Portal'} />
      </Helmet>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '1. Acceptation des conditions' : '1. Acceptance of Terms'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'En accédant à Base SaaS Portal (le "Service") ou en l’utilisant, vous acceptez d’être lié par les présentes Conditions d’utilisation. Si vous n’acceptez pas ces conditions, vous ne pouvez pas utiliser le Service. Ces conditions s’appliquent à tous les utilisateurs, gratuits comme payants.'
          : 'By accessing or using Base SaaS Portal ("the Service"), you agree to be bound by these Terms of Use. If you do not agree to these terms, you may not use the Service. These terms apply to all users, including free and paid subscribers.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '2. Description du service' : '2. Description of Service'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Base SaaS Portal fournit une plateforme logicielle cloud en mode SaaS. Les fonctionnalités peuvent varier selon votre niveau d’abonnement (Gratuit, Pro ou Entreprise). Nous nous réservons le droit de modifier, suspendre ou interrompre toute partie du Service avec un préavis raisonnable.'
          : 'Base SaaS Portal provides a cloud-based software-as-a-service platform. Features and functionality may vary depending on your subscription tier (Free, Pro, or Enterprise). We reserve the right to modify, suspend, or discontinue any part of the Service with reasonable notice.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '3. Comptes utilisateurs' : '3. User Accounts'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Vous devez fournir des informations exactes et complètes lors de la création d’un compte. Vous êtes responsable de la confidentialité de vos identifiants et de toutes les activités effectuées via votre compte. Vous devez nous signaler immédiatement toute utilisation non autorisée.'
          : 'You must provide accurate and complete information when creating an account. You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account. You must notify us immediately of any unauthorized use.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '4. Abonnements et paiements' : '4. Subscription and Payments'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Les abonnements payants sont facturés à l’avance sur une base mensuelle ou annuelle. Tous les prix sont en EUR et incluent les taxes applicables lorsque requis. Les paiements sont traités de façon sécurisée via nos fournisseurs (Paddle ou Stripe). Vous pouvez annuler votre abonnement à tout moment ; l’accès reste actif jusqu’à la fin de la période de facturation en cours.'
          : 'Paid subscriptions are billed in advance on a monthly or annual basis. All prices are in EUR and include applicable taxes where required. Payments are processed securely through our payment providers (Paddle or Stripe). You may cancel your subscription at any time; access continues until the end of the current billing period.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '5. Essais gratuits' : '5. Free Trials'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous pouvons proposer des essais gratuits pour certaines fonctionnalités premium. La durée et la disponibilité des essais sont déterminées à notre discrétion et peuvent évoluer à tout moment. À la fin d’un essai, l’accès aux fonctionnalités d’essai est retiré sauf mise à niveau de votre abonnement.'
          : 'We may offer free trials for certain premium features. Trial duration and availability are determined at our discretion and may be changed at any time. At the end of a trial, access to trial features will be revoked unless you upgrade your subscription.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '6. Utilisation acceptable' : '6. Acceptable Use'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Vous vous engagez à ne pas : (a) violer les lois applicables, (b) porter atteinte aux droits de propriété intellectuelle, (c) transmettre du code malveillant, (d) tenter un accès non autorisé au Service, (e) utiliser le Service pour du spam ou des activités frauduleuses, (f) rétroconcevoir le Service, ou (g) dépasser des limites d’usage raisonnables ou les limites de taux API.'
          : 'You agree not to: (a) violate any applicable laws, (b) infringe intellectual property rights, (c) transmit harmful code or malware, (d) attempt unauthorized access to the Service, (e) use the Service for spam or fraudulent activities, (f) reverse engineer the Service, or (g) exceed reasonable usage limits or API rate limits.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '7. Propriété intellectuelle' : '7. Intellectual Property'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Le Service et son contenu d’origine, ses fonctionnalités et son fonctionnement sont la propriété de Base SaaS Portal et sont protégés par les lois internationales sur le droit d’auteur, les marques et autres droits de propriété intellectuelle. Vos données restent votre propriété ; nous ne revendiquons aucun droit de propriété sur votre contenu.'
          : 'The Service and its original content, features, and functionality are owned by Base SaaS Portal and are protected by international copyright, trademark, and other intellectual property laws. Your data remains yours; we claim no ownership over your content.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '8. Confidentialité des données' : '8. Data Privacy'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Votre utilisation du Service est également régie par notre Politique de confidentialité, qui décrit la manière dont nous collectons, utilisons et protégeons vos données personnelles conformément au RGPD et aux autres réglementations applicables.'
          : 'Your use of the Service is also governed by our Privacy Policy, which describes how we collect, use, and protect your personal data in compliance with GDPR and other applicable data protection regulations.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '9. Limitation de responsabilité' : '9. Limitation of Liability'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Dans la limite maximale autorisée par la loi, Base SaaS Portal ne pourra être tenu responsable des dommages indirects, accessoires, spéciaux, consécutifs ou punitifs résultant de votre utilisation du Service. Notre responsabilité totale ne pourra excéder le montant que vous nous avez payé au cours des 12 mois précédant la réclamation.'
          : 'To the maximum extent permitted by law, Base SaaS Portal shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of the Service. Our total liability shall not exceed the amount you paid us in the 12 months preceding the claim.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '10. Exclusion de garanties' : '10. Disclaimer of Warranties'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Le Service est fourni "en l’état" et "selon disponibilité", sans garantie d’aucune sorte, expresse ou implicite. Nous ne garantissons pas un fonctionnement ininterrompu ou exempt d’erreurs.'
          : 'The Service is provided "as is" and "as available" without warranties of any kind, either express or implied. We do not guarantee uninterrupted or error-free operation.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '11. Résiliation' : '11. Termination'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous pouvons résilier ou suspendre votre compte à tout moment en cas de violation des présentes conditions. En cas de résiliation, votre droit d’utiliser le Service cesse immédiatement. Vous pouvez demander l’export de vos données avant résiliation conformément au RGPD.'
          : 'We may terminate or suspend your account at any time for violation of these terms. Upon termination, your right to use the Service ceases immediately. You may request export of your data before termination as provided under GDPR.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '12. Droit applicable' : '12. Governing Law'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Les présentes conditions sont régies et interprétées conformément au droit de l’Union européenne et au droit national applicable du pays où nous sommes établis, sans considération des règles de conflit de lois.'
          : 'These terms shall be governed by and construed in accordance with the laws of the European Union and the applicable national law of the country where we are established, without regard to conflict of law provisions.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '13. Modifications des conditions' : '13. Changes to Terms'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? 'Nous nous réservons le droit de modifier ces conditions à tout moment. Nous informerons les utilisateurs des changements matériels par e-mail ou notification dans l’application au moins 30 jours avant leur entrée en vigueur. La poursuite d’utilisation du Service vaut acceptation des conditions modifiées.'
          : 'We reserve the right to modify these terms at any time. We will provide notice of material changes via email or in-app notification at least 30 days before the changes take effect. Your continued use constitutes acceptance of the modified terms.'}
      </Typography>

      <Typography variant="h5" fontWeight={600} gutterBottom sx={{ mt: 4 }}>
        {isFr ? '14. Contact' : '14. Contact'}
      </Typography>
      <Typography variant="body1" paragraph>
        {isFr
          ? `Pour toute question concernant ces Conditions d’utilisation, ${legalEmail ? `contactez-nous à : ${legalEmail}.` : 'contactez-nous via la page Contact.'}`
          : `For questions about these Terms of Use, ${legalEmail ? `please contact us at: ${legalEmail}.` : 'please use the Contact page.'}`}
      </Typography>
    </LegalLayout>
  );
}
