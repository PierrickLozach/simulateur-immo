import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  InputAdornment,
  Link,
  Paper,
  Radio,
  RadioGroup,
  Rating,
  Slider,
  Snackbar,
  Tab,
  Tabs,
  TextField,
  Typography,
  Select,
  MenuItem,
} from '@mui/material';
import {
  Add as AddIcon,
  ArrowBack,
  CloudUpload,
  Delete as DeleteIcon,
  ExpandMore,
  Home as HomeIcon,
  PhotoCamera,
  Save as SaveIcon,
} from '@mui/icons-material';
import MainLayout from '../components/Layout/MainLayout';
import { useAuth } from '../contexts/AuthContext';
import { visitsApi } from '../utils/api';

// Checklist sections configuration
const CHECKLIST_SECTIONS = {
  section1Environment: {
    title: '1. Environnement, accès et potentiel commercial',
    items: [
      { label: 'Emplacement cohérent avec demande location saisonnière', type: 'boolean' },
      { label: 'Stationnement facile à proximité', type: 'boolean' },
      { label: 'Garage / box / place privative présent', type: 'boolean' },
      { label: 'Accès simple pour arrivée autonome des voyageurs', type: 'boolean' },
      { label: "Commerces et points d'intérêt à distance attractive", type: 'boolean' },
      { label: 'Transports / gare / aéroport / axes routiers accessibles', type: 'boolean' },
      { label: 'Nuisances extérieures limitées (route, bars, école, chantier)', type: 'boolean' },
      { label: 'Vis-à-vis acceptable pour clientèle locative', type: 'boolean' },
      { label: 'Exposition générale attractive', type: 'boolean' },
      { label: 'Terrasse / extérieur bien exposé', type: 'boolean' },
      { label: "Surface du terrain (m²)", type: 'number', placeholder: 'm²' },
      { label: 'Sécurité du quartier satisfaisante', type: 'boolean' },
    ],
  },
  section2Structure: {
    title: '2. Structure, enveloppe et ouvertures',
    items: [
      { label: 'Année de construction', type: 'year' },
      { label: 'Façade / toiture / gouttières en bon état', type: 'boolean' },
      { label: 'Humidité visible absente', type: 'boolean' },
      { label: 'Isolation générale correcte', type: 'boolean' },
      { label: "Type d'isolation", type: 'select', options: ['Aucune', 'Murs intérieur', 'Murs extérieur (ITE)', 'Combles perdus', 'Combles aménagés', 'Toiture', 'Complète'] },
      { label: 'Menuiseries en bon état', type: 'boolean' },
      { label: 'Type de fenêtres', type: 'select', options: ['PVC', 'Aluminium', 'Bois', 'Mixte bois-alu', 'Autre'] },
      { label: 'Type de vitrage', type: 'select', options: ['Simple', 'Double', 'Triple', 'Double renforcé'] },
      { label: 'Fermeture correcte de toutes les fenêtres', type: 'boolean' },
      { label: 'Type de volets', type: 'select', options: ['Roulants PVC', 'Roulants alu', 'Battants bois', 'Battants PVC', 'Persiennes', 'Aucun'] },
      { label: 'État des volets', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Portes extérieures en bon état', type: 'boolean' },
      { label: 'Serrures sécurisées (3 points ou plus)', type: 'boolean' },
      { label: 'Garde-corps conformes', type: 'boolean' },
    ],
  },
  section3Comfort: {
    title: '3. Confort, lumière et expérience voyageur',
    items: [
      { label: 'Lumière naturelle satisfaisante', type: 'boolean' },
      { label: 'Disposition pièce de vie agréable', type: 'boolean' },
      { label: 'Hauteur sous plafond (m)', type: 'number', placeholder: 'm' },
      { label: 'Nuisances sonores voisinage', type: 'select', options: ['Aucune', 'Faibles', 'Modérées', 'Importantes'] },
      { label: 'Bruits de canalisations', type: 'select', options: ['Aucun', 'Faibles', 'Gênants'] },
      { label: 'Isolation phonique intérieure satisfaisante', type: 'boolean' },
      { label: "Odeurs d'humidité ou renfermé", type: 'boolean' },
      { label: 'Ventilation naturelle suffisante', type: 'boolean' },
      { label: 'Extérieur exploitable (terrasse, jardin)', type: 'boolean' },
      { label: "Atout vue / ambiance pour l'annonce", type: 'boolean' },
    ],
  },
  section4Heating: {
    title: '4. Chauffage, climatisation, ventilation et eau chaude',
    items: [
      { label: 'Type de chauffage', type: 'select', options: ['Gaz individuel', 'Gaz collectif', 'Électrique', 'Fioul', 'PAC air-air', 'PAC air-eau', 'Poêle bois', 'Poêle granulés', 'Cheminée insert', 'Chauffage urbain', 'Mixte'] },
      { label: 'État du chauffage', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Année installation chauffage', type: 'year' },
      { label: 'Année dernier entretien', type: 'year' },
      { label: 'Coût annuel énergie (€)', type: 'number', placeholder: '€/an' },
      { label: 'Type de radiateurs', type: 'select', options: ['Fonte', 'Acier', 'Aluminium', 'Électrique inertie', 'Électrique convecteur', 'Plancher chauffant eau', 'Plancher chauffant élec', 'Radiateurs design', 'Mixte'] },
      { label: 'Nombre de radiateurs', type: 'number', placeholder: 'unités' },
      { label: 'État des radiateurs', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Type de climatisation', type: 'select', options: ['Aucune', 'Split mural', 'Multi-split', 'Gainable', 'Cassette', 'Mobile', 'Réversible PAC'] },
      { label: 'Année installation clim', type: 'year' },
      { label: 'Type production eau chaude', type: 'select', options: ['Cumulus électrique', 'Chauffe-eau gaz', 'Chaudière gaz', 'Chaudière fioul', 'Ballon thermodynamique', 'Chauffe-eau solaire', 'PAC', 'Instantané gaz', 'Instantané élec'] },
      { label: 'Capacité eau chaude', type: 'select', options: ['< 100L', '100-150L', '150-200L', '200-300L', '> 300L', 'Instantané'] },
      { label: 'État chauffe-eau', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Type de VMC', type: 'select', options: ['Aucune', 'Simple flux auto', 'Simple flux hygro', 'Double flux', 'VMI'] },
      { label: 'VMC fonctionnelle', type: 'boolean' },
    ],
  },
  section5Electrical: {
    title: '5. Électricité, sécurité et conformité',
    items: [
      { label: 'Tableau électrique récent', type: 'boolean' },
      { label: 'Année mise aux normes électrique', type: 'year' },
      { label: 'Différentiels 30mA présents', type: 'boolean' },
      { label: 'Prises en bon état', type: 'boolean' },
      { label: 'Nombre de prises suffisant', type: 'boolean' },
      { label: 'Anomalies visibles (fils, traces)', type: 'boolean' },
      { label: 'Éclairage fonctionnel', type: 'boolean' },
      { label: 'Détecteurs de fumée installés', type: 'boolean' },
      { label: 'Type connexion internet', type: 'select', options: ['Fibre', 'ADSL', 'VDSL', 'Box 4G/5G', 'Satellite', 'Non éligible', 'À vérifier'] },
      { label: 'Classe DPE', type: 'select', options: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'Non communiqué'] },
      { label: 'Consommation DPE (kWh/m²/an)', type: 'number', placeholder: 'kWh/m²/an' },
      { label: 'Diagnostics élec/gaz disponibles', type: 'boolean' },
    ],
  },
  section6Kitchen: {
    title: "6. Cuisine et salle d'eau",
    items: [
      { label: 'Cuisine exploitable sans travaux', type: 'boolean' },
      { label: 'État plan de travail', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Rangements suffisants', type: 'boolean' },
      { label: 'État évier/robinetterie', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
      { label: 'Hotte présente et fonctionnelle', type: 'boolean' },
      { label: 'Emplacements électroménager cohérents', type: 'boolean' },
      { label: "État salle d'eau", type: 'select', options: ['Neuve', 'Bon état', 'Usée', 'À refaire'] },
      { label: 'Fuites visibles', type: 'boolean' },
      { label: "Pression d'eau", type: 'select', options: ['Bonne', 'Moyenne', 'Faible'] },
      { label: 'Évacuations fonctionnelles', type: 'boolean' },
      { label: 'État WC', type: 'select', options: ['Neuf', 'Bon état', 'Usé', 'À remplacer'] },
    ],
  },
  section7Works: {
    title: '7. Travaux et rentabilité',
    items: [
      { label: 'Niveau de travaux', type: 'select', options: ['Aucun', 'Rafraîchissement', 'Rénovation légère', 'Rénovation lourde', 'Restructuration'] },
      { label: 'Budget travaux estimé (€)', type: 'number', placeholder: '€' },
      { label: 'Parties communes en bon état', type: 'boolean' },
      { label: 'Copro autorise location saisonnière', type: 'select', options: ['Oui', 'Non', 'À vérifier', 'Pas de copro'] },
      { label: 'Charges copro mensuelles (€)', type: 'number', placeholder: '€/mois' },
      { label: 'Taxe foncière annuelle (€)', type: 'number', placeholder: '€/an' },
      { label: 'Capacité couchages actuelle', type: 'number', placeholder: 'pers.' },
      { label: 'Capacité couchages optimisée', type: 'number', placeholder: 'pers.' },
      { label: 'Loyer saisonnier estimé (€/nuit)', type: 'number', placeholder: '€/nuit' },
      { label: 'Taux occupation estimé (%)', type: 'number', placeholder: '%' },
      { label: 'Rentabilité brute cible atteignable', type: 'boolean' },
    ],
  },
  section8Questions: {
    title: '8. Questions à poser au vendeur',
    items: [
      { label: 'Historique travaux disponible', type: 'boolean' },
      { label: 'Sinistres / dégâts des eaux passés', type: 'boolean' },
      { label: 'Factures énergie communiquées', type: 'boolean' },
      { label: 'Taxe de séjour applicable (€/nuit)', type: 'number', placeholder: '€/nuit' },
      { label: 'Raison de la vente', type: 'text', placeholder: 'Raison...' },
      { label: 'Durée en vente (mois)', type: 'number', placeholder: 'mois' },
      { label: 'Éléments inclus dans la vente', type: 'text', placeholder: 'Cuisine équipée, meubles...' },
      { label: 'Nuisances signalées', type: 'text', placeholder: 'Voisinage, bruit...' },
    ],
  },
};

const ChecklistItem = ({ item, value, onChange }) => {
  const itemObj = typeof item === 'string' ? { label: item, type: 'boolean' } : item;
  
  // Type SELECT
  if (itemObj.type === 'select') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
          {itemObj.label}
        </Typography>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <Select
            value={value || ''}
            onChange={(e) => onChange(e.target.value || null)}
            displayEmpty
          >
            <MenuItem value=""><em>-</em></MenuItem>
            {itemObj.options.map((opt) => (
              <MenuItem key={opt} value={opt}>{opt}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
    );
  }
  
  // Type YEAR
  if (itemObj.type === 'year') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
          {itemObj.label}
        </Typography>
        <TextField
          size="small"
          type="number"
          placeholder="Année"
          value={value || ''}
          onChange={(e) => onChange(e.target.value || null)}
          sx={{ width: 100 }}
          inputProps={{ min: 1900, max: 2030 }}
        />
      </Box>
    );
  }
  
  // Type NUMBER
  if (itemObj.type === 'number') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
          {itemObj.label}
        </Typography>
        <TextField
          size="small"
          type="number"
          placeholder={itemObj.placeholder || ''}
          value={value || ''}
          onChange={(e) => onChange(e.target.value || null)}
          sx={{ width: 120 }}
        />
      </Box>
    );
  }
  
  // Type TEXT
  if (itemObj.type === 'text') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
          {itemObj.label}
        </Typography>
        <TextField
          size="small"
          placeholder={itemObj.placeholder || ''}
          value={value || ''}
          onChange={(e) => onChange(e.target.value || null)}
          sx={{ width: 200 }}
        />
      </Box>
    );
  }

  // Type BOOLEAN (défaut)
  const options = ['oui', 'non', 'verifier', 'na'];
  const labels = { oui: 'Oui', non: 'Non', verifier: '?', na: 'N/A' };
  const colors = { oui: 'success', non: 'error', verifier: 'warning', na: 'default' };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
      <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
        {itemObj.label}
      </Typography>
      <Box sx={{ display: 'flex', gap: 0.5 }}>
        {options.map((opt) => (
          <Chip
            key={opt}
            label={labels[opt]}
            size="small"
            color={value === opt ? colors[opt] : 'default'}
            variant={value === opt ? 'filled' : 'outlined'}
            onClick={() => onChange(value === opt ? null : opt)}
            sx={{ minWidth: 40 }}
          />
        ))}
      </Box>
    </Box>
  );
};

const ChecklistSection = ({ sectionKey, config, data, onChange }) => {
  const sectionData = data || { items: {}, notes: '' };
  
  const handleItemChange = (index, value) => {
    const newItems = { ...sectionData.items, [index]: value };
    onChange({ ...sectionData, items: newItems });
  };

  const handleNotesChange = (notes) => {
    onChange({ ...sectionData, notes });
  };

  const completedCount = Object.values(sectionData.items || {}).filter(v => v).length;
  const totalCount = config.items.length;

  return (
    <Accordion>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
          <Typography>{config.title}</Typography>
          <Chip
            size="small"
            label={`${completedCount}/${totalCount}`}
            color={completedCount === totalCount ? 'success' : 'default'}
          />
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        {config.items.map((item, index) => (
          <ChecklistItem
            key={index}
            item={item}
            value={sectionData.items?.[index]}
            onChange={(val) => handleItemChange(index, val)}
          />
        ))}
        <TextField
          fullWidth
          multiline
          rows={2}
          label="Notes complémentaires"
          value={sectionData.notes || ''}
          onChange={(e) => handleNotesChange(e.target.value)}
          sx={{ mt: 2 }}
        />
      </AccordionDetails>
    </Accordion>
  );
};

export default function VisitFormPage() {
  const navigate = useNavigate();
  const { visitId } = useParams();
  const [searchParams] = useSearchParams();
  const projectIdParam = searchParams.get('projectId');
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const fileInputRef = useRef(null);

  const isEditMode = !!visitId;

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [formData, setFormData] = useState({
    projectId: projectIdParam || '',
    address: '',
    visitDate: new Date().toISOString().split('T')[0],
    listingReference: '',
    askingPrice: '',
    charges: '',
    contactName: '',
    contactPhone: '',
    propertyType: '',
    livingArea: '',
    potentialSleeps: '',
    ratingProfitability: 5,
    ratingAppeal: 5,
    ratingWorkRisk: 5,
    section1Environment: { items: {}, notes: '' },
    section2Structure: { items: {}, notes: '' },
    section3Comfort: { items: {}, notes: '' },
    section4Heating: { items: {}, notes: '' },
    section5Electrical: { items: {}, notes: '' },
    section6Kitchen: { items: {}, notes: '' },
    section7Works: { items: {}, notes: '' },
    section8Questions: { items: {}, notes: '' },
    verdictDecision: '',
    verdictOfferFrom: '',
    verdictWorksBudget: '',
    verdictBlockers: '',
    verdictStrengths: '',
  });

  const loadVisit = useCallback(async () => {
    if (!visitId) return;
    try {
      setLoading(true);
      const response = await visitsApi.getVisit(visitId);
      const visit = response.data.data?.visit;
      setFormData({
        ...formData,
        projectId: visit.projectId,
        address: visit.address || '',
        visitDate: visit.visitDate ? visit.visitDate.split('T')[0] : '',
        listingReference: visit.listingReference || '',
        askingPrice: visit.askingPrice || '',
        charges: visit.charges || '',
        contactName: visit.contactName || '',
        contactPhone: visit.contactPhone || '',
        propertyType: visit.propertyType || '',
        livingArea: visit.livingArea || '',
        potentialSleeps: visit.potentialSleeps || '',
        ratingProfitability: visit.ratingProfitability ?? 5,
        ratingAppeal: visit.ratingAppeal ?? 5,
        ratingWorkRisk: visit.ratingWorkRisk ?? 5,
        section1Environment: visit.section1Environment || { items: {}, notes: '' },
        section2Structure: visit.section2Structure || { items: {}, notes: '' },
        section3Comfort: visit.section3Comfort || { items: {}, notes: '' },
        section4Heating: visit.section4Heating || { items: {}, notes: '' },
        section5Electrical: visit.section5Electrical || { items: {}, notes: '' },
        section6Kitchen: visit.section6Kitchen || { items: {}, notes: '' },
        section7Works: visit.section7Works || { items: {}, notes: '' },
        section8Questions: visit.section8Questions || { items: {}, notes: '' },
        verdictDecision: visit.verdictDecision || '',
        verdictOfferFrom: visit.verdictOfferFrom || '',
        verdictWorksBudget: visit.verdictWorksBudget || '',
        verdictBlockers: visit.verdictBlockers || '',
        verdictStrengths: visit.verdictStrengths || '',
      });
      setPhotos(visit.photos || []);
    } catch (err) {
      setError('Erreur lors du chargement de la visite');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [visitId]);

  useEffect(() => {
    if (isAuthenticated && isEditMode) {
      loadVisit();
    }
  }, [isAuthenticated, isEditMode, loadVisit]);

  const handleChange = (field) => (e) => {
    const value = e.target?.value ?? e;
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSectionChange = (sectionKey) => (data) => {
    setFormData((prev) => ({ ...prev, [sectionKey]: data }));
  };

  const handleSave = async () => {
    if (!formData.address.trim()) {
      setSnackbar({ open: true, message: 'L\'adresse est obligatoire', severity: 'error' });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        askingPrice: formData.askingPrice ? parseFloat(formData.askingPrice) : null,
        charges: formData.charges ? parseFloat(formData.charges) : null,
        livingArea: formData.livingArea ? parseFloat(formData.livingArea) : null,
        potentialSleeps: formData.potentialSleeps ? parseInt(formData.potentialSleeps) : null,
      };

      if (isEditMode) {
        await visitsApi.updateVisit(visitId, payload);
        setSnackbar({ open: true, message: 'Visite mise à jour', severity: 'success' });
      } else {
        const response = await visitsApi.createVisit(payload);
        setSnackbar({ open: true, message: 'Visite créée', severity: 'success' });
        navigate(`/visites/${response.data.data?.visit?.id}/edit`, { replace: true });
      }
    } catch (err) {
      setSnackbar({ open: true, message: 'Erreur lors de la sauvegarde', severity: 'error' });
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = e.target.files;
    if (!files?.length || !visitId) return;

    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('photo', file);
        await visitsApi.uploadPhoto(visitId, fd);
      }
      loadVisit();
      setSnackbar({ open: true, message: 'Photo(s) ajoutée(s)', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: 'Erreur upload photo', severity: 'error' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeletePhoto = async (photoId) => {
    try {
      await visitsApi.deletePhoto(photoId);
      setPhotos(photos.filter(p => p.id !== photoId));
      setSnackbar({ open: true, message: 'Photo supprimée', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: 'Erreur suppression photo', severity: 'error' });
    }
  };

  if (authLoading || loading) {
    return <MainLayout><Box sx={{ p: 3 }}><Typography>Chargement...</Typography></Box></MainLayout>;
  }
  if (!isAuthenticated) {
    navigate('/login');
    return null;
  }

  return (
    <MainLayout>
      <Helmet>
        <title>{isEditMode ? 'Modifier la visite' : 'Nouvelle visite'}</title>
      </Helmet>

      <Box sx={{ p: { xs: 2, md: 3 } }}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <IconButton onClick={() => navigate(-1)}>
              <ArrowBack />
            </IconButton>
            <Typography variant="h5" component="h1">
              {isEditMode ? 'Modifier la visite' : 'Nouvelle visite'}
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Grid container spacing={3}>
          {/* General Info */}
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Informations générales</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={8}>
                  <TextField
                    fullWidth
                    required
                    label="Adresse du bien"
                    value={formData.address}
                    onChange={handleChange('address')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="date"
                    label="Date de visite"
                    value={formData.visitDate}
                    onChange={handleChange('visitDate')}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Référence annonce"
                    value={formData.listingReference}
                    onChange={handleChange('listingReference')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Prix affiché (€)"
                    value={formData.askingPrice}
                    onChange={handleChange('askingPrice')}
                    InputProps={{ startAdornment: <InputAdornment position="start">€</InputAdornment> }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Charges (€/mois)"
                    value={formData.charges}
                    onChange={handleChange('charges')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Interlocuteur"
                    value={formData.contactName}
                    onChange={handleChange('contactName')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Téléphone"
                    value={formData.contactPhone}
                    onChange={handleChange('contactPhone')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Type de bien"
                    value={formData.propertyType}
                    onChange={handleChange('propertyType')}
                    placeholder="Maison, Appartement..."
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Surface habitable (m²)"
                    value={formData.livingArea}
                    onChange={handleChange('livingArea')}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Couchages potentiels"
                    value={formData.potentialSleeps}
                    onChange={handleChange('potentialSleeps')}
                  />
                </Grid>
              </Grid>
            </Paper>
          </Grid>

          {/* Quick Ratings */}
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Notation rapide</Typography>
              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <Typography gutterBottom>Rentabilité estimée: {formData.ratingProfitability}/10</Typography>
                  <Slider
                    value={formData.ratingProfitability}
                    onChange={(_, v) => handleChange('ratingProfitability')(v)}
                    min={0}
                    max={10}
                    marks
                    valueLabelDisplay="auto"
                    color="success"
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <Typography gutterBottom>Coup de cœur: {formData.ratingAppeal}/10</Typography>
                  <Slider
                    value={formData.ratingAppeal}
                    onChange={(_, v) => handleChange('ratingAppeal')(v)}
                    min={0}
                    max={10}
                    marks
                    valueLabelDisplay="auto"
                    color="secondary"
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <Typography gutterBottom>Risque travaux: {formData.ratingWorkRisk}/10</Typography>
                  <Slider
                    value={formData.ratingWorkRisk}
                    onChange={(_, v) => handleChange('ratingWorkRisk')(v)}
                    min={0}
                    max={10}
                    marks
                    valueLabelDisplay="auto"
                    color="warning"
                  />
                </Grid>
              </Grid>
            </Paper>
          </Grid>

          {/* Checklist Sections */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>Check-list de visite</Typography>
            {Object.entries(CHECKLIST_SECTIONS).map(([key, config]) => (
              <ChecklistSection
                key={key}
                sectionKey={key}
                config={config}
                data={formData[key]}
                onChange={handleSectionChange(key)}
              />
            ))}
          </Grid>

          {/* Verdict */}
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>9. Verdict</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    label="Décision après visite"
                    value={formData.verdictDecision}
                    onChange={handleChange('verdictDecision')}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Offre envisageable à partir de"
                    value={formData.verdictOfferFrom}
                    onChange={handleChange('verdictOfferFrom')}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Budget travaux estimé"
                    value={formData.verdictWorksBudget}
                    onChange={handleChange('verdictWorksBudget')}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    label="Points bloquants"
                    value={formData.verdictBlockers}
                    onChange={handleChange('verdictBlockers')}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    multiline
                    rows={2}
                    label="Atouts majeurs pour l'exploitation saisonnière"
                    value={formData.verdictStrengths}
                    onChange={handleChange('verdictStrengths')}
                  />
                </Grid>
              </Grid>
            </Paper>
          </Grid>

          {/* Photos */}
          {isEditMode && (
            <Grid item xs={12}>
              <Paper sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6">Photos du bien</Typography>
                  <Button
                    variant="outlined"
                    startIcon={<PhotoCamera />}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? 'Upload...' : 'Ajouter des photos'}
                  </Button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    hidden
                    multiple
                    accept="image/*"
                    onChange={handlePhotoUpload}
                  />
                </Box>
                {photos.length === 0 ? (
                  <Typography color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                    Aucune photo. Cliquez sur "Ajouter des photos" pour en télécharger.
                  </Typography>
                ) : (
                  <ImageList cols={4} gap={8}>
                    {photos.map((photo) => (
                      <ImageListItem key={photo.id}>
                        <img
                          src={visitsApi.getPhotoUrl(photo.id)}
                          alt={photo.originalName}
                          loading="lazy"
                          style={{ height: 150, objectFit: 'cover' }}
                        />
                        <ImageListItemBar
                          actionIcon={
                            <IconButton
                              sx={{ color: 'white' }}
                              onClick={() => handleDeletePhoto(photo.id)}
                            >
                              <DeleteIcon />
                            </IconButton>
                          }
                        />
                      </ImageListItem>
                    ))}
                  </ImageList>
                )}
              </Paper>
            </Grid>
          )}
        </Grid>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </MainLayout>
  );
}
