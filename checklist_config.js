// Nouvelle configuration CHECKLIST_SECTIONS avec types select pour les questions "identifié"
// À intégrer dans VisitFormPage.js

const CHECKLIST_SECTIONS = {
  section1Environment: {
    title: '1. Environnement, accès et potentiel commercial',
    items: [
      { label: 'Emplacement cohérent avec demande location saisonnière', type: 'boolean' },
      { label: 'Stationnement facile à proximité', type: 'boolean' },
      { label: 'Garage / box / place privative présent', type: 'boolean' },
      { label: 'Accès simple pour arrivée autonome des voyageurs', type: 'boolean' },
      { label: 'Commerces et points d\'intérêt à distance attractive', type: 'boolean' },
      { label: 'Transports / gare / aéroport / axes routiers accessibles', type: 'boolean' },
      { label: 'Nuisances extérieures limitées (route, bars, école, chantier)', type: 'boolean' },
      { label: 'Vis-à-vis acceptable pour clientèle locative', type: 'boolean' },
      { label: 'Exposition générale attractive', type: 'boolean' },
      { label: 'Terrasse / extérieur bien exposé', type: 'boolean' },
      { label: 'Surface du terrain adaptée à l\'usage visé', type: 'boolean' },
      { label: 'Sécurité du quartier satisfaisante', type: 'boolean' },
    ],
  },
  section2Structure: {
    title: '2. Structure, enveloppe et ouvertures',
    items: [
      { label: 'Date de construction connue', type: 'boolean' },
      { label: 'Façade / toiture / gouttières en bon état', type: 'boolean' },
      { label: 'Humidité visible absente', type: 'boolean' },
      { label: 'Isolation générale correcte', type: 'boolean' },
      { label: 'Type d\'isolation connu (murs, combles, toiture)', type: 'boolean' },
      { label: 'Menuiseries en bon état', type: 'boolean' },
      { label: 'Type de fenêtres', type: 'select', options: ['PVC', 'Aluminium', 'Bois', 'Mixte bois-alu', 'Autre'] },
      { label: 'Type de vitrage', type: 'select', options: ['Simple', 'Double', 'Triple', 'Double renforcé'] },
      { label: 'Fermeture correcte de toutes les fenêtres', type: 'boolean' },
      { label: 'Volets présents', type: 'boolean' },
      { label: 'Type de volets', type: 'select', options: ['Roulants PVC', 'Roulants alu', 'Battants bois', 'Battants PVC', 'Persiennes', 'Aucun'] },
      { label: 'Portes extérieures en bon état', type: 'boolean' },
      { label: 'Serrures rassurantes', type: 'boolean' },
      { label: 'Garde-corps conformes (fenêtres, balcon, terrasse)', type: 'boolean' },
    ],
  },
  section3Comfort: {
    title: '3. Confort, lumière et expérience voyageur',
    items: [
      { label: 'Lumière naturelle satisfaisante dans la pièce de vie', type: 'boolean' },
      { label: 'Disposition de la pièce de vie agréable', type: 'boolean' },
      { label: 'Hauteur sous plafond / sensation d\'espace valorisante', type: 'boolean' },
      { label: 'Bruits d\'impact perceptibles (pas, chocs)', type: 'boolean' },
      { label: 'Bruits d\'eau perceptibles (canalisations)', type: 'boolean' },
      { label: 'Isolation phonique intérieure satisfaisante', type: 'boolean' },
      { label: 'Aucune odeur d\'humidité ou de renfermé', type: 'boolean' },
      { label: 'Ventilation naturelle suffisante', type: 'boolean' },
      { label: 'Extérieur exploitable commercialement', type: 'boolean' },
      { label: 'Vue / ambiance atout pour l\'annonce', type: 'boolean' },
    ],
  },
  section4Heating: {
    title: '4. Chauffage, climatisation, ventilation et eau chaude',
    items: [
      { label: 'Type de chauffage', type: 'select', options: ['Gaz individuel', 'Gaz collectif', 'Électrique', 'Fioul', 'Pompe à chaleur air-air', 'Pompe à chaleur air-eau', 'Poêle bois', 'Poêle granulés', 'Cheminée insert', 'Chauffage urbain', 'Mixte'] },
      { label: 'État chauffage satisfaisant', type: 'boolean' },
      { label: 'Date installation chauffage connue', type: 'boolean' },
      { label: 'Dernier entretien justifiable', type: 'boolean' },
      { label: 'Coût annuel énergie obtenu', type: 'boolean' },
      { label: 'Radiateurs en bon état', type: 'boolean' },
      { label: 'Type de radiateurs', type: 'select', options: ['Fonte', 'Acier', 'Aluminium', 'Électrique inertie', 'Électrique convecteur', 'Plancher chauffant eau', 'Plancher chauffant électrique', 'Radiateurs design', 'Mixte'] },
      { label: 'Nombre radiateurs cohérent', type: 'boolean' },
      { label: 'Climatisation présente', type: 'boolean' },
      { label: 'Type de climatisation', type: 'select', options: ['Split mural', 'Multi-split', 'Gainable', 'Cassette', 'Mobile', 'Réversible PAC', 'Aucune'] },
      { label: 'Date installation/entretien clim connue', type: 'boolean' },
      { label: 'Type de production eau chaude', type: 'select', options: ['Cumulus électrique', 'Chauffe-eau gaz', 'Chaudière gaz', 'Chaudière fioul', 'Ballon thermodynamique', 'Chauffe-eau solaire', 'Pompe à chaleur', 'Instantané gaz', 'Instantané électrique'] },
      { label: 'État ballon/chauffe-eau satisfaisant', type: 'boolean' },
      { label: 'Capacité eau chaude', type: 'select', options: ['< 100L', '100-150L', '150-200L', '200-300L', '> 300L', 'Instantané'] },
      { label: 'VMC présente', type: 'boolean' },
      { label: 'Type de VMC', type: 'select', options: ['Simple flux autoréglable', 'Simple flux hygroréglable', 'Double flux', 'VMI', 'Aucune VMC'] },
    ],
  },
  section5Electrical: {
    title: '5. Électricité, sécurité et conformité',
    items: [
      { label: 'Tableau électrique propre et récent', type: 'boolean' },
      { label: 'Différentiels/protections adaptées', type: 'boolean' },
      { label: 'Prises en bon état', type: 'boolean' },
      { label: 'Nombre prises suffisant', type: 'boolean' },
      { label: 'Aucune anomalie visible (fils, traces de chauffe)', type: 'boolean' },
      { label: 'Éclairage fonctionnel et bien réparti', type: 'boolean' },
      { label: 'Détecteur(s) fumée présent(s)', type: 'boolean' },
      { label: 'Accès internet', type: 'select', options: ['Fibre', 'ADSL', 'VDSL', 'Box 4G/5G', 'Satellite', 'Non éligible', 'À vérifier'] },
      { label: 'Diagnostics disponibles', type: 'boolean' },
      { label: 'Classe DPE', type: 'select', options: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'Non communiqué'] },
      { label: 'Diagnostics élec/gaz/plomb/termites disponibles', type: 'boolean' },
      { label: 'Autres certifications communiquées', type: 'boolean' },
    ],
  },
  section6Kitchen: {
    title: '6. Cuisine, salle d\'eau et fonctionnalité',
    items: [
      { label: 'Cuisine exploitable sans gros travaux', type: 'boolean' },
      { label: 'Plan de travail en bon état', type: 'boolean' },
      { label: 'Rangements suffisants', type: 'boolean' },
      { label: 'Évier/robinetterie en bon état', type: 'boolean' },
      { label: 'Hotte aspirante présente', type: 'boolean' },
      { label: 'Hotte fonctionnelle', type: 'boolean' },
      { label: 'Emplacement électroménager cohérent', type: 'boolean' },
      { label: 'Salle d\'eau en bon état', type: 'boolean' },
      { label: 'Aucune fuite visible', type: 'boolean' },
      { label: 'Pression d\'eau satisfaisante', type: 'boolean' },
      { label: 'Évacuations fonctionnelles', type: 'boolean' },
      { label: 'WC en bon état', type: 'boolean' },
    ],
  },
  section7Works: {
    title: '7. Travaux, copropriété et rentabilité',
    items: [
      { label: 'Travaux immédiats à prévoir', type: 'boolean' },
      { label: 'Travaux esthétiques seulement', type: 'boolean' },
      { label: 'Travaux lourds potentiels', type: 'boolean' },
      { label: 'Parties communes en bon état', type: 'boolean' },
      { label: 'Règlement copro compatible location saisonnière', type: 'boolean' },
      { label: 'Charges copro cohérentes', type: 'boolean' },
      { label: 'Détail taxe foncière connu', type: 'boolean' },
      { label: 'Bien valorisable sur plateformes', type: 'boolean' },
      { label: 'Capacité couchages optimisable', type: 'boolean' },
      { label: 'Rentabilité brute cible atteignable', type: 'boolean' },
      { label: 'Budget achat+travaux sous contrôle', type: 'boolean' },
      { label: 'Coût annuel détaillé connu', type: 'boolean' },
      { label: 'Taxe de séjour connue', type: 'boolean' },
      { label: 'Valeur locative estimée connue', type: 'boolean' },
    ],
  },
  section8Questions: {
    title: '8. Questions à poser absolument',
    items: [
      { label: 'Historique travaux et factures disponibles ?', type: 'boolean' },
      { label: 'Sinistres / dégâts des eaux passés ?', type: 'boolean' },
      { label: 'Montant moyen factures énergie ?', type: 'boolean' },
      { label: 'Détail taxe foncière ?', type: 'boolean' },
      { label: 'Taxe de séjour applicable ?', type: 'boolean' },
      { label: 'Valeur locative communiquée ?', type: 'boolean' },
      { label: 'Règles copro location courte durée ?', type: 'boolean' },
      { label: 'Pourquoi le bien est vendu ?', type: 'boolean' },
      { label: 'Depuis quand en vente ?', type: 'boolean' },
      { label: 'Quels éléments restent ?', type: 'boolean' },
      { label: 'Nuisances connues ?', type: 'boolean' },
    ],
  },
};

// Nouveau composant ChecklistItem avec support select
const ChecklistItem = ({ item, value, onChange }) => {
  if (item.type === 'select') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'flex-start', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
          {item.label}
        </Typography>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <Select
            value={value || ''}
            onChange={(e) => onChange(e.target.value || null)}
            displayEmpty
          >
            <MenuItem value="">
              <em>Non renseigné</em>
            </MenuItem>
            {item.options.map((opt) => (
              <MenuItem key={opt} value={opt}>{opt}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
    );
  }

  // Type boolean (défaut)
  const options = ['oui', 'non', 'verifier', 'na'];
  const labels = { oui: 'Oui', non: 'Non', verifier: 'À vérifier', na: 'N/A' };
  const colors = { oui: 'success', non: 'error', verifier: 'warning', na: 'default' };

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
      <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 200 }}>
        {item.label}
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
            sx={{ minWidth: 50 }}
          />
        ))}
      </Box>
    </Box>
  );
};

// Modifier ChecklistSection pour passer l'item complet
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
            item={typeof item === 'string' ? { label: item, type: 'boolean' } : item}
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

// N'oublie pas d'ajouter ces imports en haut du fichier :
// import { Select, MenuItem } from '@mui/material';
