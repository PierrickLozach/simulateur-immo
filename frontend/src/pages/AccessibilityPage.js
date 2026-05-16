import { Helmet } from 'react-helmet-async';
import { Typography, List, ListItem, ListItemText } from '@mui/material';
import { useTranslation } from 'react-i18next';
import LegalLayout from '../components/Legal/LegalLayout';

export default function AccessibilityPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <LegalLayout title={t('footer.accessibility')}>
      <Helmet>
        <title>{t('footer.accessibility')} - {t('common.appName')}</title>
      </Helmet>

      <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
        {isFr
          ? 'Ce modèle est conçu pour respecter les principes WCAG 2.1 AA. Il inclut une structure sémantique, des parcours clavier, un contraste adapté et des libellés compatibles avec les technologies d’assistance.'
          : 'This template is designed to align with WCAG 2.1 AA principles. It includes semantic structure, keyboard navigation patterns, color contrast support, and assistive-technology friendly labels.'}
      </Typography>
      <List>
        <ListItem disableGutters>
          <ListItemText primary={isFr ? 'Lien de contournement vers le contenu principal sur chaque page' : 'Skip link to main content on every page'} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={isFr ? 'États de focus visibles pour la navigation clavier' : 'Visible focus states for keyboard navigation'} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={isFr ? 'Les contrôles de thème et de langue sont accessibles clavier et lecteur d’écran' : 'Theme controls and language controls are keyboard and screen-reader accessible'} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={isFr ? 'Les champs de formulaire incluent des libellés et un retour de validation' : 'Form controls include labels and validation feedback'} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={isFr ? 'Mise en page responsive sur desktop, tablette et mobile' : 'Responsive layouts across desktop, tablet, and mobile'} />
        </ListItem>
      </List>
    </LegalLayout>
  );
}
