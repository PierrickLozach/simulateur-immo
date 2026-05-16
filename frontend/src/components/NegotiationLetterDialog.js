import { useState, useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  ContentCopy,
  Delete as DeleteIcon,
  Download,
  Email as EmailIcon,
} from '@mui/icons-material';

const SEVERITY_CONFIG = {
  critical: { label: 'Critique', color: 'error' },
  major: { label: 'Majeur', color: 'warning' },
  minor: { label: 'Mineur', color: 'info' },
  cosmetic: { label: 'Cosmétique', color: 'default' },
};

const CATEGORY_OPTIONS = [
  'Toiture',
  'Façade',
  'Structure',
  'Électricité',
  'Plomberie',
  'Chauffage',
  'Isolation',
  'Humidité',
  'Menuiseries',
  'Cuisine',
  'Salle de bain',
  'Revêtements',
  'Extérieur',
  'Autre',
];

const DEFAULT_ISSUES = [
  { id: '1', category: 'Électricité', issue: 'Tableau électrique non conforme', severity: 'critical', cost: 3500, selected: true },
  { id: '2', category: 'Toiture', issue: 'Tuiles à remplacer', severity: 'major', cost: 1500, selected: true },
  { id: '3', category: 'Isolation', issue: 'Combles non isolés', severity: 'major', cost: 3000, selected: true },
];

export default function NegotiationLetterDialog({ open, onClose, simulation }) {
  const [strategy, setStrategy] = useState('partial'); // full, partial, split
  const [buyerName, setBuyerName] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [showLetter, setShowLetter] = useState(false);
  const [copied, setCopied] = useState(false);

  // Extract property info from simulation data
  const propertyInfo = useMemo(() => {
    return {
      address: simulation?.address || '[Adresse du bien]',
      price: simulation?.price || 0,
      workCost: simulation?.workCost || 0,
      netYield: simulation?.netYield || 0,
      grossYield: simulation?.grossYield || 0,
    };
  }, [simulation]);

  const [propertyPrice, setPropertyPrice] = useState(propertyInfo.price || 250000);
  const [propertyAddress, setPropertyAddress] = useState(propertyInfo.address);

  // Use default issues (user can add/edit)
  const [workingIssues, setWorkingIssues] = useState(DEFAULT_ISSUES);

  const selectedIssues = workingIssues.filter(i => i.selected);
  const totalCost = selectedIssues.reduce((sum, i) => sum + (i.cost || 0), 0);

  const negotiationAmount = strategy === 'full'
    ? totalCost
    : strategy === 'partial'
      ? Math.round(totalCost * 0.7)
      : Math.round(totalCost * 0.5);

  const proposedPrice = propertyPrice - negotiationAmount;

  const toggleIssue = (id) => {
    setWorkingIssues(workingIssues.map(i => 
      i.id === id ? { ...i, selected: !i.selected } : i
    ));
  };

  const updateIssue = (id, field, value) => {
    setWorkingIssues(workingIssues.map(i =>
      i.id === id ? { ...i, [field]: value } : i
    ));
  };

  const addIssue = () => {
    setWorkingIssues([
      ...workingIssues,
      {
        id: `new-${Date.now()}`,
        category: 'Autre',
        issue: '',
        severity: 'minor',
        cost: 500,
        selected: true,
      },
    ]);
  };

  const removeIssue = (id) => {
    setWorkingIssues(workingIssues.filter(i => i.id !== id));
  };

  const generateLetter = () => {
    const today = new Date().toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
    
    const criticalIssues = selectedIssues.filter(i => i.severity === 'critical');
    const majorIssues = selectedIssues.filter(i => i.severity === 'major');
    const otherIssues = selectedIssues.filter(i => !['critical', 'major'].includes(i.severity));

    let letter = `${buyerName || '[Votre nom]'}
[Votre adresse]
[Code postal, Ville]

${sellerName || '[Nom du vendeur]'}
[Adresse du vendeur]

Le ${today}

Objet : Proposition d'achat révisée suite à visite technique - ${propertyAddress}

Madame, Monsieur,

Suite à notre visite du bien situé ${propertyAddress} et à l'inspection technique réalisée, nous souhaitons vous faire part de nos observations et vous soumettre une proposition d'achat révisée.

**Constats de l'inspection**

L'inspection a révélé plusieurs points nécessitant des travaux :

`;

    if (criticalIssues.length > 0) {
      letter += `*Travaux urgents (sécurité/conformité) :*\n`;
      criticalIssues.forEach(i => {
        letter += `- ${i.category} : ${i.issue} — estimation : ${i.cost?.toLocaleString('fr-FR')} €\n`;
      });
      letter += '\n';
    }

    if (majorIssues.length > 0) {
      letter += `*Travaux importants :*\n`;
      majorIssues.forEach(i => {
        letter += `- ${i.category} : ${i.issue} — estimation : ${i.cost?.toLocaleString('fr-FR')} €\n`;
      });
      letter += '\n';
    }

    if (otherIssues.length > 0) {
      letter += `*Autres travaux :*\n`;
      otherIssues.forEach(i => {
        letter += `- ${i.category} : ${i.issue} — estimation : ${i.cost?.toLocaleString('fr-FR')} €\n`;
      });
      letter += '\n';
    }

    letter += `**Montant total des travaux estimés : ${totalCost.toLocaleString('fr-FR')} €**

`;

    const strategyText = {
      full: `Compte tenu de ces éléments, nous vous proposons d'acquérir le bien au prix de **${proposedPrice.toLocaleString('fr-FR')} €** (au lieu de ${propertyPrice.toLocaleString('fr-FR')} €), soit une réduction de ${negotiationAmount.toLocaleString('fr-FR')} € correspondant au montant des travaux à réaliser.`,
      partial: `Nous comprenons que certains de ces travaux étaient peut-être déjà intégrés dans votre prix de vente. Toutefois, compte tenu de l'ampleur des réparations nécessaires, nous vous proposons d'acquérir le bien au prix de **${proposedPrice.toLocaleString('fr-FR')} €** (au lieu de ${propertyPrice.toLocaleString('fr-FR')} €), soit une réduction de ${negotiationAmount.toLocaleString('fr-FR')} € représentant environ 70% du coût des travaux.`,
      split: `Dans un esprit de compromis et souhaitant aboutir rapidement à un accord, nous vous proposons de partager équitablement le coût des travaux. Notre offre s'élève donc à **${proposedPrice.toLocaleString('fr-FR')} €** (au lieu de ${propertyPrice.toLocaleString('fr-FR')} €), soit une réduction de ${negotiationAmount.toLocaleString('fr-FR')} € correspondant à 50% du montant estimé des réparations.`,
    };

    letter += strategyText[strategy];

    letter += `

Cette proposition reste valable 7 jours et est soumise à l'obtention de notre financement.

Nous restons à votre disposition pour échanger sur ces éléments et espérons parvenir à un accord satisfaisant pour les deux parties.

Dans l'attente de votre retour, veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.

${buyerName || '[Signature]'}`;

    return letter;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateLetter());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([generateLetter()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lettre_negociation_${propertyAddress.replace(/[^a-z0-9]/gi, '_').substring(0, 30)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClose = () => {
    setShowLetter(false);
    onClose();
  };

  return (
    <Dialog 
      open={open} 
      onClose={handleClose} 
      maxWidth="lg" 
      fullWidth
      PaperProps={{ sx: { minHeight: '80vh' } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <EmailIcon color="primary" />
        Générer une lettre de négociation
      </DialogTitle>

      <DialogContent dividers>
        {!showLetter ? (
          <Grid container spacing={3}>
            {/* Left column - Property & Issues */}
            <Grid item xs={12} md={8}>
              {/* Property Info */}
              <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
                <Typography variant="subtitle2" gutterBottom color="primary">
                  Informations du bien
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Adresse"
                      value={propertyAddress}
                      onChange={(e) => setPropertyAddress(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Prix affiché"
                      type="number"
                      value={propertyPrice}
                      onChange={(e) => setPropertyPrice(Number(e.target.value))}
                      InputProps={{
                        endAdornment: <InputAdornment position="end">€</InputAdornment>,
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Nom du vendeur"
                      value={sellerName}
                      onChange={(e) => setSellerName(e.target.value)}
                      placeholder="M. et Mme..."
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Votre nom"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                    />
                  </Grid>
                </Grid>
              </Paper>

              {/* Issues List */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="subtitle2" color="primary">
                  Points à négocier ({selectedIssues.length} sélectionnés)
                </Typography>
                <Button size="small" startIcon={<AddIcon />} onClick={addIssue}>
                  Ajouter
                </Button>
              </Box>

              <Box sx={{ maxHeight: 350, overflow: 'auto' }}>
                {workingIssues.map((issue) => (
                  <Paper
                    key={issue.id}
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      mb: 1,
                      opacity: issue.selected ? 1 : 0.5,
                      borderColor: issue.selected ? 'primary.main' : 'divider',
                    }}
                  >
                    <Grid container spacing={1} alignItems="center">
                      <Grid item xs="auto">
                        <Checkbox
                          checked={issue.selected}
                          onChange={() => toggleIssue(issue.id)}
                          size="small"
                        />
                      </Grid>
                      <Grid item xs={12} sm={3}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Catégorie</InputLabel>
                          <Select
                            value={issue.category}
                            label="Catégorie"
                            onChange={(e) => updateIssue(issue.id, 'category', e.target.value)}
                          >
                            {CATEGORY_OPTIONS.map(cat => (
                              <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid item xs={12} sm>
                        <TextField
                          fullWidth
                          size="small"
                          label="Description"
                          value={issue.issue}
                          onChange={(e) => updateIssue(issue.id, 'issue', e.target.value)}
                        />
                      </Grid>
                      <Grid item xs={6} sm={2}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Gravité</InputLabel>
                          <Select
                            value={issue.severity}
                            label="Gravité"
                            onChange={(e) => updateIssue(issue.id, 'severity', e.target.value)}
                          >
                            {Object.entries(SEVERITY_CONFIG).map(([key, { label }]) => (
                              <MenuItem key={key} value={key}>{label}</MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Grid>
                      <Grid item xs={6} sm={2}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Coût"
                          type="number"
                          value={issue.cost}
                          onChange={(e) => updateIssue(issue.id, 'cost', Number(e.target.value))}
                          InputProps={{
                            endAdornment: <InputAdornment position="end">€</InputAdornment>,
                          }}
                        />
                      </Grid>
                      <Grid item xs="auto">
                        <IconButton size="small" color="error" onClick={() => removeIssue(issue.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Grid>
                    </Grid>
                    {issue.source && (
                      <Typography variant="caption" color="text.secondary" sx={{ ml: 5 }}>
                        Source: {issue.source}
                      </Typography>
                    )}
                  </Paper>
                ))}
              </Box>
            </Grid>

            {/* Right column - Summary & Strategy */}
            <Grid item xs={12} md={4}>
              <Paper variant="outlined" sx={{ p: 2, position: 'sticky', top: 16 }}>
                <Typography variant="subtitle2" gutterBottom color="primary">
                  Récapitulatif
                </Typography>

                <Box sx={{ textAlign: 'center', py: 2 }}>
                  <Typography variant="caption" color="text.secondary">
                    Coût total travaux
                  </Typography>
                  <Typography variant="h5" color="warning.main" fontWeight="bold">
                    {totalCost.toLocaleString('fr-FR')} €
                  </Typography>
                </Box>

                <Divider sx={{ my: 2 }} />

                <Typography variant="subtitle2" gutterBottom>
                  Stratégie de négociation
                </Typography>
                <Grid container spacing={1} sx={{ mb: 2 }}>
                  {[
                    { value: 'full', label: '100%', desc: 'Agressive' },
                    { value: 'partial', label: '70%', desc: 'Équilibrée' },
                    { value: 'split', label: '50%', desc: 'Compromis' },
                  ].map(opt => (
                    <Grid item xs={4} key={opt.value}>
                      <Paper
                        variant={strategy === opt.value ? 'elevation' : 'outlined'}
                        elevation={strategy === opt.value ? 3 : 0}
                        sx={{
                          p: 1,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: strategy === opt.value ? 'primary.main' : 'transparent',
                          color: strategy === opt.value ? 'primary.contrastText' : 'text.primary',
                          '&:hover': { bgcolor: strategy === opt.value ? 'primary.dark' : 'action.hover' },
                        }}
                        onClick={() => setStrategy(opt.value)}
                      >
                        <Typography variant="subtitle2" fontWeight="bold">
                          {opt.label}
                        </Typography>
                        <Typography variant="caption">
                          {opt.desc}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>

                <Divider sx={{ my: 2 }} />

                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">
                    Réduction demandée
                  </Typography>
                  <Typography variant="h6" color="error.main">
                    -{negotiationAmount.toLocaleString('fr-FR')} €
                  </Typography>
                </Box>

                <Box sx={{ textAlign: 'center', mt: 2, p: 2, bgcolor: 'success.light', borderRadius: 2 }}>
                  <Typography variant="caption" color="success.contrastText">
                    Prix proposé
                  </Typography>
                  <Typography variant="h4" color="success.contrastText" fontWeight="bold">
                    {proposedPrice.toLocaleString('fr-FR')} €
                  </Typography>
                </Box>

                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  sx={{ mt: 3 }}
                  onClick={() => setShowLetter(true)}
                  disabled={selectedIssues.length === 0}
                >
                  Voir la lettre
                </Button>
              </Paper>
            </Grid>
          </Grid>
        ) : (
          /* Letter Preview */
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Button onClick={() => setShowLetter(false)}>
                ← Retour aux paramètres
              </Button>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  variant="outlined"
                  startIcon={<ContentCopy />}
                  onClick={handleCopy}
                  color={copied ? 'success' : 'primary'}
                >
                  {copied ? 'Copié !' : 'Copier'}
                </Button>
                <Button
                  variant="contained"
                  startIcon={<Download />}
                  onClick={handleDownload}
                >
                  Télécharger
                </Button>
              </Box>
            </Box>

            <Paper 
              variant="outlined" 
              sx={{ 
                p: 4, 
                bgcolor: 'grey.50',
                fontFamily: 'Georgia, serif',
                whiteSpace: 'pre-wrap',
                lineHeight: 1.8,
              }}
            >
              {generateLetter()}
            </Paper>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>Fermer</Button>
      </DialogActions>
    </Dialog>
  );
}
