import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../contexts/AuthContext';
import { simulationsApi } from '../utils/api';
import {
  Alert,
  alpha,
  Box,
  Button,
  Card,
  CardContent,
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
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  Popover,
  CircularProgress,
} from '@mui/material';
import {
  AccountBalance,
  Add as AddIcon,
  Calculate,
  Close as CloseIcon,
  CompareArrows as CompareIcon,
  ContentCopy as CopyIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Euro,
  FolderOpen as LoadIcon,
  Group as GroupIcon,
  Home,
  Info,
  LocationOn,
  Save as SaveIcon,
  TrendingUp,
  Visibility as ViewIcon,
  PictureAsPdf as PdfIcon,
  Link as LinkIcon,
  ChecklistRtl as ChecklistIcon,
  AttachFile as AttachIcon,
  Assessment as StressIcon,
  Email as EmailIcon,
} from '@mui/icons-material';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
} from 'recharts';
import MainLayout from '../components/Layout/MainLayout';
import NegotiationLetterDialog from '../components/NegotiationLetterDialog';

// Tax regime constants
const TAX_REGIMES = {
  LOCATION_NUE: {
    MICRO_FONCIER: { abatement: 0.30, threshold: 15000 },
    REEL: { abatement: 0 },
  },
  LMNP: {
    MICRO_BIC: { abatement: 0.50, threshold: 77700 },
    REEL: { abatement: 0 },
  },
};

// Helper to format currency
const formatCurrency = (value) => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

// Helper to format percentage
const formatPercent = (value, decimals = 2) => {
  return `${value.toFixed(decimals)} %`;
};

// Calculate monthly loan payment (annuity formula)
const calculateMonthlyPayment = (principal, annualRate, years) => {
  if (principal <= 0 || years <= 0) return 0;
  if (annualRate <= 0) return principal / (years * 12);
  
  const monthlyRate = annualRate / 100 / 12;
  const numPayments = years * 12;
  return (principal * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
    (Math.pow(1 + monthlyRate, numPayments) - 1);
};

// Calculate NPV (VAN - Valeur Actuelle Nette)
const calculateNPV = (cashFlows, discountRate) => {
  return cashFlows.reduce((npv, cf, i) => {
    return npv + cf / Math.pow(1 + discountRate, i);
  }, 0);
};

// Calculate IRR (TRI - Taux de Rendement Interne) using Newton-Raphson
const calculateIRR = (cashFlows, guess = 0.1, maxIterations = 100, tolerance = 0.0001) => {
  let rate = guess;
  
  for (let i = 0; i < maxIterations; i++) {
    const npv = calculateNPV(cashFlows, rate);
    
    // Calculate derivative
    let derivative = 0;
    cashFlows.forEach((cf, j) => {
      if (j > 0) {
        derivative -= j * cf / Math.pow(1 + rate, j + 1);
      }
    });
    
    if (Math.abs(derivative) < 1e-10) break;
    
    const newRate = rate - npv / derivative;
    
    if (Math.abs(newRate - rate) < tolerance) {
      return newRate * 100; // Return as percentage
    }
    
    rate = newRate;
    
    // Clamp rate to reasonable bounds
    if (rate < -0.99) rate = -0.99;
    if (rate > 10) rate = 10;
  }
  
  return rate * 100; // Return as percentage
};

// Generate cash flows for TRI/VAN calculation
const generateCashFlows = (investissementTotal, cashFlowAnnuel, prixRevente, fraisReventePercent, annees, apport) => {
  const flows = [-apport]; // Initial investment (negative)
  for (let i = 1; i <= annees; i++) {
    if (i < annees) {
      flows.push(cashFlowAnnuel);
    } else {
      // Last year: cash flow + net sale proceeds
      const fraisRevente = prixRevente * (fraisReventePercent / 100);
      flows.push(cashFlowAnnuel + prixRevente - fraisRevente);
    }
  }
  return flows;
};

function InputSection({ title, icon, children }) {
  return (
    <Card sx={{ mb: 3, borderRadius: 3 }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
          {icon}
          <Typography variant="h6" fontWeight={600}>
            {title}
          </Typography>
        </Box>
        {children}
      </CardContent>
    </Card>
  );
}

function NumericInput({ label, value, onChange, suffix, prefix, helperText, tooltip, min = 0, max, step = 1, ...props }) {
  const [displayValue, setDisplayValue] = useState(value?.toString() ?? '');

  // Sync displayValue when value prop changes externally
  useEffect(() => {
    const numDisplay = displayValue === '' ? '' : parseFloat(displayValue);
    if (value !== numDisplay && !(displayValue === '' && value === 0)) {
      setDisplayValue(value?.toString() ?? '');
    }
  }, [value]);

  const handleChange = (e) => {
    const raw = e.target.value;
    
    // Allow empty field
    if (raw === '') {
      setDisplayValue('');
      onChange(0);
      return;
    }

    // Remove leading zeros (except for decimals like "0.5")
    let cleaned = raw;
    if (/^0[0-9]/.test(cleaned)) {
      cleaned = cleaned.replace(/^0+/, '') || '0';
    }

    const num = parseFloat(cleaned);
    if (!isNaN(num)) {
      setDisplayValue(cleaned);
      onChange(num);
    }
  };

  const handleBlur = () => {
    // On blur, normalize the display to the actual value
    if (displayValue === '') {
      setDisplayValue('0');
    } else {
      const num = parseFloat(displayValue);
      if (!isNaN(num)) {
        setDisplayValue(num.toString());
      }
    }
  };

  return (
    <Box>
      {tooltip && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
          <Tooltip title={tooltip} arrow placement="top">
            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
          </Tooltip>
        </Box>
      )}
      <TextField
        fullWidth
        label={tooltip ? undefined : label}
        type="number"
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        InputProps={{
          startAdornment: prefix && <InputAdornment position="start">{prefix}</InputAdornment>,
          endAdornment: suffix && <InputAdornment position="end">{suffix}</InputAdornment>,
        }}
        inputProps={{ min, max, step }}
        helperText={helperText}
        variant="outlined"
        size="small"
        {...props}
      />
    </Box>
  );
}

function CompactResultCard({ label, value, subtitle, color = 'primary', tooltip }) {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const open = Boolean(anchorEl);
  
  const handleClick = (event) => {
    if (tooltip) setAnchorEl(event.currentTarget);
  };
  
  const handleClose = () => setAnchorEl(null);

  return (
    <>
      <Paper
        elevation={0}
        sx={(theme) => ({
          p: 1.5,
          borderRadius: 2,
          backgroundColor: alpha(theme.palette[color].main, 0.06),
          border: `1px solid ${alpha(theme.palette[color].main, 0.15)}`,
          height: '100%',
          cursor: tooltip ? 'pointer' : 'default',
          transition: 'all 0.2s',
          '&:hover': tooltip ? {
            backgroundColor: alpha(theme.palette[color].main, 0.12),
            borderColor: alpha(theme.palette[color].main, 0.3),
          } : {},
        })}
        onClick={handleClick}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={500} sx={{ lineHeight: 1.2 }}>
            {label}
          </Typography>
          {tooltip && <Info sx={{ fontSize: 14, color: 'text.disabled' }} />}
        </Box>
        <Typography variant="subtitle1" fontWeight={700} color={`${color}.main`} sx={{ lineHeight: 1.2 }}>
          {value}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', lineHeight: 1 }}>
            {subtitle}
          </Typography>
        )}
      </Paper>
      {tooltip && (
        <Popover
          open={open}
          anchorEl={anchorEl}
          onClose={handleClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          transformOrigin={{ vertical: 'top', horizontal: 'center' }}
          slotProps={{ paper: { sx: { p: 2, maxWidth: 350, borderRadius: 2 } } }}
        >
          <Typography variant="subtitle2" fontWeight={600} color={`${color}.main`} gutterBottom>
            {label}
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line', color: 'text.secondary' }}>
            {tooltip}
          </Typography>
        </Popover>
      )}
    </>
  );
}

function ResultCard({ label, value, subtitle, color = 'primary', tooltip }) {
  const content = (
    <Paper
      elevation={0}
      sx={(theme) => ({
        p: 2.5,
        borderRadius: 3,
        backgroundColor: alpha(theme.palette[color].main, 0.08),
        border: `1px solid ${alpha(theme.palette[color].main, 0.2)}`,
        height: '100%',
      })}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
        <Typography variant="body2" color="text.secondary" fontWeight={500}>
          {label}
        </Typography>
        {tooltip && (
          <Tooltip title={tooltip} arrow placement="top">
            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
          </Tooltip>
        )}
      </Box>
      <Typography variant="h5" fontWeight={700} color={`${color}.main`}>
        {value}
      </Typography>
      {subtitle && (
        <Typography variant="caption" color="text.secondary">
          {subtitle}
        </Typography>
      )}
    </Paper>
  );
  return content;
}

export default function SimulateurPage() {
  const { t } = useTranslation();
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  // View mode: 'projects' (list/select) | 'simulator' (edit project) | 'compare' (side by side)
  const [viewMode, setViewMode] = useState('projects');
  
  // Auto-save state
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const isLoadingProjectRef = useRef(false); // Flag to skip change detection during project load
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);

  // Project metadata
  const [projectName, setProjectName] = useState('');
  const [projectAddress, setProjectAddress] = useState('');

  // Acquisition inputs
  const [prixAchat, setPrixAchat] = useState(200000);
  const [fraisNotaire, setFraisNotaire] = useState(7.5);
  const [travaux, setTravaux] = useState(0);
  const [fraisAgence, setFraisAgence] = useState(0); // Agency fees at purchase
  const [surface, setSurface] = useState(80); // Surface in m²
  const [subventions, setSubventions] = useState(0); // MaPrimeRénov, etc.
  const [ecoPTZ, setEcoPTZ] = useState(0); // Éco-PTZ (zero-rate loan)

  // Financing inputs
  const [apportPersonnel, setApportPersonnel] = useState(40000);
  const [tauxInteret, setTauxInteret] = useState(3.5);
  const [dureeEmprunt, setDureeEmprunt] = useState(20);
  const [fraisDossier, setFraisDossier] = useState(500); // Bank file fees
  const [fraisGarantie, setFraisGarantie] = useState(1); // Guarantee fees (% of loan)
  const [fraisCourtage, setFraisCourtage] = useState(0); // Broker fees
  const [assuranceEmprunteur, setAssuranceEmprunteur] = useState(0.3); // % of loan per year

  // Rental mode: 'classique' or 'saisonniere' (default to seasonal)
  const [rentalMode, setRentalMode] = useState('saisonniere');

  // Revenue inputs - Classic rental (nu)
  const [loyerMensuel, setLoyerMensuel] = useState(800);
  const [vacanceLocative, setVacanceLocative] = useState(4);

  // Revenue inputs - Seasonal rental
  const [loyerAnnuelSaison, setLoyerAnnuelSaison] = useState(15000);
  const [commissionPlateforme, setCommissionPlateforme] = useState(15); // Airbnb ~15%
  const [fraisMenageAnnuel, setFraisMenageAnnuel] = useState(1500);
  const [fraisLinge, setFraisLinge] = useState(500);
  const [taxeSejour, setTaxeSejour] = useState(300);
  const [conciergerie, setConciergerie] = useState(0); // % of revenue

  // Revenue inputs - Meublée longue durée
  const [loyerMensuelMeuble, setLoyerMensuelMeuble] = useState(900);
  const [vacanceLocativeMeuble, setVacanceLocativeMeuble] = useState(6);
  const [turnoverMeuble, setTurnoverMeuble] = useState(1); // Changements locataires par an
  const [fraisRemiseMeuble, setFraisRemiseMeuble] = useState(300); // Frais remise en état par changement

  // Revenue inputs - Co-location
  const [nombreChambres, setNombreChambres] = useState(3);
  const [loyerParChambre, setLoyerParChambre] = useState(450);
  const [vacanceColocation, setVacanceColocation] = useState(8);
  const [turnoverColocation, setTurnoverColocation] = useState(2); // Changements par an
  const [fraisRemiseColoc, setFraisRemiseColoc] = useState(200); // Par chambre par changement

  // Common charges
  const [chargesCopro, setChargesCopro] = useState(100);
  const [taxeFonciere, setTaxeFonciere] = useState(1200);
  const [assurancePNO, setAssurancePNO] = useState(150);
  const [gestionLocative, setGestionLocative] = useState(0);
  const [assuranceGLI, setAssuranceGLI] = useState(0); // Garantie Loyers Impayés (% loyer)
  const [provisionTravaux, setProvisionTravaux] = useState(0); // Annual maintenance provision
  const [comptable, setComptable] = useState(0); // Accountant fees (régime réel)
  const [CFE, setCFE] = useState(0); // Cotisation Foncière des Entreprises (LMNP)

  // Resale inputs
  const [prixRevente, setPrixRevente] = useState(220000);
  const [anneeRevente, setAnneeRevente] = useState(10);
  const [fraisReventePercent, setFraisReventePercent] = useState(6); // Agency fees at resale (%)

  // Tax regime
  const [locationType, setLocationType] = useState('LOCATION_NUE');
  const [taxRegime, setTaxRegime] = useState('MICRO_FONCIER');

  // Copropriété et amortissements
  const [coproAllowsSeasonal, setCoproAllowsSeasonal] = useState(true);
  const [depreciationEnabled, setDepreciationEnabled] = useState(true);
  const [buildingValue, setBuildingValue] = useState(0);
  const [landValue, setLandValue] = useState(() => 0); // Will be auto-calculated
  const [furnitureValue, setFurnitureValue] = useState(5000);
  const [buildingDepreciationYears, setBuildingDepreciationYears] = useState(15);
  const [furnitureDepreciationYears, setFurnitureDepreciationYears] = useState(7);
  const [renovationDepreciationYears, setRenovationDepreciationYears] = useState(10);
  const [tauxMarginalInput, setTauxMarginalInput] = useState(30);

  // Multi-investor mode
  const [multiInvestor, setMultiInvestor] = useState(false);
  const [investors, setInvestors] = useState([
    { name: 'Investisseur 1', percent: 50, usesCredit: true, apport: 0, creditAmount: 0, creditRate: 3.5, creditDuration: 20 },
    { name: 'Investisseur 2', percent: 50, usesCredit: true, apport: 0, creditAmount: 0, creditRate: 3.5, creditDuration: 20 },
  ]);

  // Projects management
  const [projects, setProjects] = useState([]);
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [projectsLoading, setProjectsLoading] = useState(true);
  
  // Create project dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectAddress, setNewProjectAddress] = useState('');

  // Checklist visite et documents
  const [visits, setVisits] = useState([]);
  const [documents, setDocuments] = useState([]);
  
  // Compare mode
  const [projectsToCompare, setProjectsToCompare] = useState([]);
  
  // UI state
  const [snackbar, setSnackbar] = useState({ open: false, message: '' });
  const [activeTab, setActiveTab] = useState(0);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [projectToDuplicate, setProjectToDuplicate] = useState(null);
  const [duplicateName, setDuplicateName] = useState("");
  const [projectToDelete, setProjectToDelete] = useState(null);
  
  // Import d'annonce
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [negoDialogOpen, setNegoDialogOpen] = useState(false);

  // Get current state as object
  const getCurrentState = useCallback(() => ({
    projectName, projectAddress,
    prixAchat, fraisNotaire, travaux, fraisAgence, surface, subventions, ecoPTZ, rentalMode,
    loyerMensuel, vacanceLocative, loyerAnnuelSaison,
    commissionPlateforme, fraisMenageAnnuel, fraisLinge, taxeSejour, conciergerie,
    loyerMensuelMeuble, vacanceLocativeMeuble, turnoverMeuble, fraisRemiseMeuble,
    nombreChambres, loyerParChambre, vacanceColocation, turnoverColocation, fraisRemiseColoc,
    chargesCopro, taxeFonciere, assurancePNO, gestionLocative,
    assuranceGLI, provisionTravaux, comptable, CFE,
    prixRevente, anneeRevente, fraisReventePercent,
    apportPersonnel, tauxInteret, dureeEmprunt,
    fraisDossier, fraisGarantie, fraisCourtage, assuranceEmprunteur,
    locationType, taxRegime, multiInvestor, investors,
    coproAllowsSeasonal, depreciationEnabled,
    buildingValue, landValue, furnitureValue,
    buildingDepreciationYears, furnitureDepreciationYears, renovationDepreciationYears,
    tauxMarginalInput,
    visits, documents,
  }), [
    projectName, projectAddress,
    prixAchat, fraisNotaire, travaux, fraisAgence, surface, subventions, ecoPTZ, rentalMode,
    loyerMensuel, vacanceLocative, loyerAnnuelSaison,
    commissionPlateforme, fraisMenageAnnuel, fraisLinge, taxeSejour, conciergerie,
    loyerMensuelMeuble, vacanceLocativeMeuble, turnoverMeuble, fraisRemiseMeuble,
    nombreChambres, loyerParChambre, vacanceColocation, turnoverColocation, fraisRemiseColoc,
    chargesCopro, taxeFonciere, assurancePNO, gestionLocative,
    assuranceGLI, provisionTravaux, comptable, CFE,
    prixRevente, anneeRevente, fraisReventePercent,
    apportPersonnel, tauxInteret, dureeEmprunt,
    fraisDossier, fraisGarantie, fraisCourtage, assuranceEmprunteur,
    locationType, taxRegime, multiInvestor, investors,
    coproAllowsSeasonal, depreciationEnabled,
    buildingValue, landValue, furnitureValue,
    buildingDepreciationYears, furnitureDepreciationYears, renovationDepreciationYears,
    tauxMarginalInput, visits, documents,
  ]);

  // Load state from object
  const loadState = useCallback((state) => {
    if (state.projectName !== undefined) setProjectName(state.projectName);
    if (state.projectAddress !== undefined) setProjectAddress(state.projectAddress);
    if (state.prixAchat !== undefined) setPrixAchat(state.prixAchat);
    if (state.fraisNotaire !== undefined) setFraisNotaire(state.fraisNotaire);
    if (state.travaux !== undefined) setTravaux(state.travaux);
    if (state.fraisAgence !== undefined) setFraisAgence(state.fraisAgence);
    if (state.surface !== undefined) setSurface(state.surface);
    if (state.subventions !== undefined) setSubventions(state.subventions);
    if (state.ecoPTZ !== undefined) setEcoPTZ(state.ecoPTZ);
    if (state.rentalMode !== undefined) setRentalMode(state.rentalMode);
    if (state.loyerMensuel !== undefined) setLoyerMensuel(state.loyerMensuel);
    if (state.vacanceLocative !== undefined) setVacanceLocative(state.vacanceLocative);
    if (state.loyerAnnuelSaison !== undefined) setLoyerAnnuelSaison(state.loyerAnnuelSaison);
    if (state.commissionPlateforme !== undefined) setCommissionPlateforme(state.commissionPlateforme);
    if (state.fraisMenageAnnuel !== undefined) setFraisMenageAnnuel(state.fraisMenageAnnuel);
    if (state.fraisLinge !== undefined) setFraisLinge(state.fraisLinge);
    if (state.taxeSejour !== undefined) setTaxeSejour(state.taxeSejour);
    if (state.conciergerie !== undefined) setConciergerie(state.conciergerie);
    if (state.loyerMensuelMeuble !== undefined) setLoyerMensuelMeuble(state.loyerMensuelMeuble);
    if (state.vacanceLocativeMeuble !== undefined) setVacanceLocativeMeuble(state.vacanceLocativeMeuble);
    if (state.turnoverMeuble !== undefined) setTurnoverMeuble(state.turnoverMeuble);
    if (state.fraisRemiseMeuble !== undefined) setFraisRemiseMeuble(state.fraisRemiseMeuble);
    if (state.nombreChambres !== undefined) setNombreChambres(state.nombreChambres);
    if (state.loyerParChambre !== undefined) setLoyerParChambre(state.loyerParChambre);
    if (state.vacanceColocation !== undefined) setVacanceColocation(state.vacanceColocation);
    if (state.turnoverColocation !== undefined) setTurnoverColocation(state.turnoverColocation);
    if (state.fraisRemiseColoc !== undefined) setFraisRemiseColoc(state.fraisRemiseColoc);
    if (state.chargesCopro !== undefined) setChargesCopro(state.chargesCopro);
    if (state.taxeFonciere !== undefined) setTaxeFonciere(state.taxeFonciere);
    if (state.assurancePNO !== undefined) setAssurancePNO(state.assurancePNO);
    if (state.gestionLocative !== undefined) setGestionLocative(state.gestionLocative);
    if (state.assuranceGLI !== undefined) setAssuranceGLI(state.assuranceGLI);
    if (state.provisionTravaux !== undefined) setProvisionTravaux(state.provisionTravaux);
    if (state.comptable !== undefined) setComptable(state.comptable);
    if (state.CFE !== undefined) setCFE(state.CFE);
    if (state.prixRevente !== undefined) setPrixRevente(state.prixRevente);
    if (state.anneeRevente !== undefined) setAnneeRevente(state.anneeRevente);
    if (state.fraisReventePercent !== undefined) setFraisReventePercent(state.fraisReventePercent);
    if (state.apportPersonnel !== undefined) setApportPersonnel(state.apportPersonnel);
    if (state.tauxInteret !== undefined) setTauxInteret(state.tauxInteret);
    if (state.dureeEmprunt !== undefined) setDureeEmprunt(state.dureeEmprunt);
    if (state.fraisDossier !== undefined) setFraisDossier(state.fraisDossier);
    if (state.fraisGarantie !== undefined) setFraisGarantie(state.fraisGarantie);
    if (state.fraisCourtage !== undefined) setFraisCourtage(state.fraisCourtage);
    if (state.assuranceEmprunteur !== undefined) setAssuranceEmprunteur(state.assuranceEmprunteur);
    if (state.locationType !== undefined) setLocationType(state.locationType);
    if (state.taxRegime !== undefined) setTaxRegime(state.taxRegime);
    if (state.multiInvestor !== undefined) setMultiInvestor(state.multiInvestor);
    if (state.investors !== undefined) {
      // S'assurer que chaque investisseur a tous les champs requis
      const completeInvestors = state.investors.map(inv => ({
        name: inv.name || 'Investisseur',
        percent: inv.percent || 0,
        usesCredit: inv.usesCredit !== undefined ? inv.usesCredit : true,
        apport: inv.apport || 0,
        creditAmount: inv.creditAmount || 0,
        creditRate: inv.creditRate !== undefined ? inv.creditRate : 3.5,
        creditDuration: inv.creditDuration || 20,
      }));
      setInvestors(completeInvestors);
    }
    // Amortissements et fiscalité
    if (state.coproAllowsSeasonal !== undefined) setCoproAllowsSeasonal(state.coproAllowsSeasonal);
    if (state.depreciationEnabled !== undefined) setDepreciationEnabled(state.depreciationEnabled);
    if (state.buildingValue !== undefined) setBuildingValue(state.buildingValue);
    if (state.landValue !== undefined) setLandValue(state.landValue);
    if (state.furnitureValue !== undefined) setFurnitureValue(state.furnitureValue);
    if (state.buildingDepreciationYears !== undefined) setBuildingDepreciationYears(state.buildingDepreciationYears);
    if (state.furnitureDepreciationYears !== undefined) setFurnitureDepreciationYears(state.furnitureDepreciationYears);
    if (state.renovationDepreciationYears !== undefined) setRenovationDepreciationYears(state.renovationDepreciationYears);
    if (state.tauxMarginalInput !== undefined) setTauxMarginalInput(state.tauxMarginalInput);
    if (state.visits !== undefined) setVisits(state.visits);
    if (state.documents !== undefined) setDocuments(state.documents);
  }, []);

  // Load projects from API on mount
  useEffect(() => {
    if (isAuthenticated) {
      setProjectsLoading(true);
      simulationsApi.list()
        .then(res => {
          const sims = res.data?.data?.simulations || [];
          const loadedProjects = sims.map(s => ({
            id: s.id,
            name: s.name,
            address: s.data?.projectAddress || '',
            date: new Date(s.createdAt).toLocaleDateString('fr-FR'),
            updatedAt: s.updatedAt,
            data: s.data,
          }));
          setProjects(loadedProjects);
          setProjectsLoading(false);
        })
        .catch(err => {
          console.warn('Failed to load projects from API', err);
          setProjectsLoading(false);
        });
    } else {
      setProjectsLoading(false);
    }
  }, [isAuthenticated]);

  // Reset taxRegime when locationType changes
  useEffect(() => {
    if (locationType === 'LOCATION_NUE' && !['MICRO_FONCIER', 'REEL'].includes(taxRegime)) {
      setTaxRegime('MICRO_FONCIER');
    } else if (locationType === 'LMNP' && !['MICRO_BIC', 'REEL'].includes(taxRegime)) {
      setTaxRegime('MICRO_BIC');
    }
  }, [locationType, taxRegime]);

  // Auto-sync locationType with rentalMode
  useEffect(() => {
    if (rentalMode === 'classique') {
      if (locationType !== 'LOCATION_NUE') setLocationType('LOCATION_NUE');
    } else {
      // Meublée, co-location, saisonnière = LMNP
      if (locationType !== 'LMNP') setLocationType('LMNP');
    }
  }, [rentalMode, locationType]);

  // Mark as unsaved when data changes (only in simulator mode with a project)
  useEffect(() => {
    // Skip during project load to avoid false "unsaved" state
    if (isLoadingProjectRef.current) {
      return;
    }
    if (viewMode === 'simulator' && currentProjectId) {
      setHasUnsavedChanges(true);
    }
  }, [
    projectName, projectAddress,
    prixAchat, fraisNotaire, travaux, fraisAgence, surface, subventions, ecoPTZ,
    loyerMensuel, vacanceLocative, loyerAnnuelSaison, commissionPlateforme,
    fraisMenageAnnuel, fraisLinge, taxeSejour, conciergerie,
    loyerMensuelMeuble, vacanceLocativeMeuble, turnoverMeuble, fraisRemiseMeuble,
    nombreChambres, loyerParChambre, vacanceColocation, turnoverColocation, fraisRemiseColoc,
    chargesCopro, taxeFonciere, assurancePNO, gestionLocative,
    assuranceGLI, provisionTravaux, comptable, CFE,
    prixRevente, anneeRevente, fraisReventePercent,
    apportPersonnel, tauxInteret, dureeEmprunt,
    fraisDossier, fraisGarantie, fraisCourtage, assuranceEmprunteur,
    locationType, taxRegime, multiInvestor, investors,
    rentalMode, coproAllowsSeasonal, depreciationEnabled,
    buildingValue, landValue, furnitureValue,
    buildingDepreciationYears, furnitureDepreciationYears, renovationDepreciationYears,
    tauxMarginalInput, visits, documents,
  ]);

  // Auto-save with debounce
  useEffect(() => {
    if (!hasUnsavedChanges || !currentProjectId || !isAuthenticated) return;
    
    const timeoutId = setTimeout(async () => {
      setIsSaving(true);
      try {
        const state = getCurrentState();
        await simulationsApi.update(currentProjectId, { data: state });
        setProjects(prev => prev.map(p => 
          p.id === currentProjectId 
            ? { ...p, data: state, address: state.projectAddress || '', date: new Date().toLocaleDateString('fr-FR') }
            : p
        ));
        setHasUnsavedChanges(false);
        setLastSaved(new Date());
      } catch (err) {
        console.error('Auto-save failed', err);
        setSnackbar({ open: true, message: 'Erreur de sauvegarde automatique' });
      } finally {
        setIsSaving(false);
      }
    }, 2000); // 2 second debounce
    
    return () => clearTimeout(timeoutId);
  }, [hasUnsavedChanges, currentProjectId, isAuthenticated, getCurrentState]);

  // Create new project
  const handleCreateProject = useCallback(async () => {
    if (!newProjectName.trim()) return;
    
    try {
      const initialState = {
        projectName: newProjectName.trim(),
        projectAddress: newProjectAddress.trim(),
        prixAchat: 200000,
        fraisNotaire: 7.5,
        travaux: 0,
        fraisAgence: 0,
        surface: 80,
        subventions: 0,
        ecoPTZ: 0,
        rentalMode: 'saisonniere',
        loyerMensuel: 800,
        vacanceLocative: 4,
        loyerAnnuelSaison: 15000,
        commissionPlateforme: 15,
        fraisMenageAnnuel: 1500,
        fraisLinge: 500,
        taxeSejour: 300,
        conciergerie: 0,
        chargesCopro: 100,
        taxeFonciere: 1200,
        assurancePNO: 150,
        gestionLocative: 0,
        assuranceGLI: 0,
        provisionTravaux: 0,
        comptable: 0,
        CFE: 0,
        prixRevente: 220000,
        anneeRevente: 10,
        fraisReventePercent: 6,
        apportPersonnel: 40000,
        tauxInteret: 3.5,
        dureeEmprunt: 20,
        fraisDossier: 500,
        fraisGarantie: 1,
        fraisCourtage: 0,
        assuranceEmprunteur: 0.3,
        locationType: 'LOCATION_NUE',
        taxRegime: 'MICRO_FONCIER',
        multiInvestor: false,
        investors: [
          { name: 'Investisseur 1', percent: 50, usesCredit: true, apport: 0, creditAmount: 0, creditRate: 3.5, creditDuration: 20 },
          { name: 'Investisseur 2', percent: 50, usesCredit: true, apport: 0, creditAmount: 0, creditRate: 3.5, creditDuration: 20 }
        ],
      };
      
      const res = await simulationsApi.create({
        name: newProjectName.trim(),
        data: initialState,
      });
      
      const proj = res.data?.data?.simulation;
      if (proj) {
        const newProject = {
          id: proj.id,
          name: proj.name,
          address: newProjectAddress.trim(),
          date: new Date(proj.createdAt).toLocaleDateString('fr-FR'),
          data: proj.data,
        };
        setProjects(prev => [newProject, ...prev]);
        
        // Load the new project
        isLoadingProjectRef.current = true;
        loadState(initialState);
        setProjectName(newProjectName.trim());
        setProjectAddress(newProjectAddress.trim());
        setCurrentProjectId(proj.id);
        setHasUnsavedChanges(false);
        setViewMode('simulator');
        setTimeout(() => { isLoadingProjectRef.current = false; }, 0);
        setSnackbar({ open: true, message: `Projet "${newProjectName}" créé` });
      }
      
      setCreateDialogOpen(false);
      setNewProjectName('');
      setNewProjectAddress('');
    } catch (err) {
      console.error('Failed to create project', err);
      setSnackbar({ open: true, message: 'Erreur lors de la création du projet' });
    }
  }, [newProjectName, newProjectAddress, loadState]);

  // Select and load a project
  const handleSelectProject = useCallback((proj) => {
    isLoadingProjectRef.current = true;
    loadState(proj.data);
    setProjectName(proj.name);
    setProjectAddress(proj.data?.projectAddress || '');
    setCurrentProjectId(proj.id);
    setHasUnsavedChanges(false);
    setViewMode('simulator');
    // Reset flag after React has processed the state updates
    setTimeout(() => { isLoadingProjectRef.current = false; }, 0);
  }, [loadState]);

  // Delete a project
  const handleDeleteProject = useCallback(async () => {
    if (!projectToDelete) return;
    
    try {
      await simulationsApi.delete(projectToDelete.id);
      setProjects(prev => prev.filter(p => p.id !== projectToDelete.id));
      
      // If we deleted the current project, go back to projects view
      if (currentProjectId === projectToDelete.id) {
        setCurrentProjectId(null);
        setViewMode('projects');
      }
      
      // Remove from comparison if selected
      setProjectsToCompare(prev => prev.filter(p => p.id !== projectToDelete.id));
      
      setSnackbar({ open: true, message: `Projet "${projectToDelete.name}" supprimé` });
    } catch (err) {
      console.error('Failed to delete project', err);
      setSnackbar({ open: true, message: 'Erreur lors de la suppression' });
    } finally {
      setDeleteConfirmOpen(false);
      setProjectToDelete(null);
    }
  }, [projectToDelete, currentProjectId]);

  // Toggle project for comparison
  const toggleProjectForCompare = useCallback((proj) => {
    setProjectsToCompare(prev => {
      const isSelected = prev.some(p => p.id === proj.id);
      if (isSelected) {
        return prev.filter(p => p.id !== proj.id);
      } else if (prev.length < 2) {
        return [...prev, proj];
      } else {
        // Replace the first one
        return [prev[1], proj];
      }
    });
  }, []);
  // Duplicate a project
  const openDuplicateDialog = useCallback((proj) => {
    setProjectToDuplicate(proj);
    setDuplicateName(proj.name + ' (copie)');
    setDuplicateDialogOpen(true);
  }, []);

  const handleDuplicateProject = useCallback(async () => {
    if (!projectToDuplicate || !duplicateName.trim()) return;
    try {
      // Deep copy all project data
      const sourceData = projectToDuplicate.data || {};
      const duplicatedData = JSON.parse(JSON.stringify(sourceData));
      duplicatedData.projectName = duplicateName.trim();
      
      const res = await simulationsApi.create({
        name: duplicateName.trim(),
        address: sourceData.projectAddress || projectToDuplicate.address || '',
        data: duplicatedData
      });
      if (res.data) {
        setProjects(prev => [...prev, {
          id: res.data.id,
          name: res.data.name,
          address: res.data.address,
          date: new Date().toLocaleDateString(),
          data: res.data.data
        }]);
        setDuplicateDialogOpen(false);
        setProjectToDuplicate(null);
      }
    } catch (err) {
      console.error('Failed to duplicate:', err);
    }
  }, [projectToDuplicate, duplicateName]);



  // Start comparison
  const handleStartComparison = useCallback(() => {
    if (projectsToCompare.length === 2) {
      setViewMode('compare');
    }
  }, [projectsToCompare]);

  // Go back to projects list
  const handleBackToProjects = useCallback(() => {
    setViewMode('projects');
  }, []);

  // Calculate project metrics for comparison
  const calculateProjectMetrics = useCallback((data) => {
    if (!data) return null;
    
    // Same logic as calculations useMemo
    const fraisNotaireAmount = data.prixAchat * ((data.fraisNotaire || 7.5) / 100);
    const investissementSansGarantie = data.prixAchat + fraisNotaireAmount + (data.travaux || 0) + (data.fraisAgence || 0) + (data.fraisDossier || 500) + (data.fraisCourtage || 0);
    
    // Loan amount before guarantee fees
    const montantEmpruntBrut = Math.max(0, investissementSansGarantie - (data.apportPersonnel || 0) - (data.subventions || 0) - (data.ecoPTZ || 0));
    
    // Guarantee fees based on actual loan amount
    const fraisGarantieAmount = montantEmpruntBrut * ((data.fraisGarantie || 1) / 100);
    const investissementTotal = investissementSansGarantie + fraisGarantieAmount;
    
    // Final loan amount
    const montantEmprunt = montantEmpruntBrut + fraisGarantieAmount;
    
    const mensualiteCredit = calculateMonthlyPayment(montantEmprunt, data.tauxInteret || 3.5, data.dureeEmprunt || 20);
    const assuranceEmprunteurAnnuelle = montantEmprunt * ((data.assuranceEmprunteur || 0.3) / 100);
    
    let loyerAnnuelBrut, loyerAnnuelNet, chargesSaisonnieres = 0;
    let fraisTurnover = 0;
    
    if (data.rentalMode === 'classique') {
      loyerAnnuelBrut = (data.loyerMensuel || 800) * 12;
      const tauxOccupation = (100 - (data.vacanceLocative || 4)) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
    } else if (data.rentalMode === 'meublee') {
      loyerAnnuelBrut = (data.loyerMensuelMeuble || 900) * 12;
      const tauxOccupation = (100 - (data.vacanceLocativeMeuble || 6)) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
      fraisTurnover = (data.turnoverMeuble || 1) * (data.fraisRemiseMeuble || 500);
    } else if (data.rentalMode === 'colocation') {
      loyerAnnuelBrut = (data.loyerParChambre || 450) * (data.nombreChambres || 3) * 12;
      const tauxOccupation = (100 - (data.vacanceColocation || 8)) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
      fraisTurnover = (data.turnoverColocation || 2) * (data.fraisRemiseColoc || 300) * (data.nombreChambres || 3);
    } else {
      loyerAnnuelBrut = data.loyerAnnuelSaison || 15000;
      const commissionAmount = loyerAnnuelBrut * ((data.commissionPlateforme || 15) / 100);
      chargesSaisonnieres = commissionAmount + (data.fraisMenageAnnuel || 0) + (data.fraisLinge || 0);
      if ((data.conciergerie || 0) > 0) {
        chargesSaisonnieres += loyerAnnuelBrut * (data.conciergerie / 100);
      }
      loyerAnnuelNet = loyerAnnuelBrut - chargesSaisonnieres;
    }
    
    const totalCharges = ((data.chargesCopro || 100) * 12) + (data.taxeFonciere || 1200) + 
                         (data.assurancePNO || 150) + (loyerAnnuelNet * ((data.gestionLocative || 0) / 100)) +
                         (loyerAnnuelNet * ((data.assuranceGLI || 0) / 100)) + (data.provisionTravaux || 0) +
                         (data.comptable || 0) + (data.locationType === 'LMNP' ? (data.CFE || 0) : 0) +
                         fraisTurnover;
    
    const rendementBrut = (loyerAnnuelBrut / investissementTotal) * 100;
    const rendementNet = ((loyerAnnuelNet - totalCharges) / investissementTotal) * 100;
    
    const mensualiteTotale = mensualiteCredit + (assuranceEmprunteurAnnuelle / 12);
    const cashFlowMensuel = (loyerAnnuelNet / 12) - (totalCharges / 12) - mensualiteTotale;
    
    // Price per m²
    const prixM2 = data.surface > 0 ? data.prixAchat / data.surface : 0;
    
    // Resale calculation
    const anneeRevente = data.anneeRevente || 10;
    const fraisRevente = (data.prixRevente || data.prixAchat) * ((data.fraisReventePercent || 6) / 100);
    const plusValueBrute = (data.prixRevente || data.prixAchat) - data.prixAchat - (data.travaux || 0);
    const plusValueNette = plusValueBrute - fraisRevente;
    const cashFlowCumule = cashFlowMensuel * 12 * anneeRevente;
    const gainTotal = plusValueNette + cashFlowCumule;
    
    return {
      investissementTotal,
      montantEmprunt,
      mensualiteCredit,
      mensualiteTotale,
      loyerAnnuelBrut,
      loyerAnnuelNet,
      totalCharges,
      rendementBrut,
      rendementNet,
      cashFlowMensuel,
      cashFlowAnnuel: cashFlowMensuel * 12,
      prixM2,
      plusValueBrute,
      plusValueNette,
      cashFlowCumule,
      gainTotal,
      anneeRevente,
    };
  }, []);

  // Copy share link
  const handleCopyLink = useCallback(async () => {
    const state = getCurrentState();
    const params = new URLSearchParams();
    Object.entries(state).forEach(([key, value]) => {
      if (typeof value === 'object') {
        params.set(key, JSON.stringify(value));
      } else {
        params.set(key, String(value));
      }
    });
    const url = `${window.location.origin}/simulateur?${params.toString()}`;
    
    try {
      await navigator.clipboard.writeText(url);
      setSnackbar({ open: true, message: 'Lien copié dans le presse-papier' });
    } catch (err) {
      // Fallback for HTTP or unsupported browsers
      const textArea = document.createElement('textarea');
      textArea.value = url;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setSnackbar({ open: true, message: 'Lien copié dans le presse-papier' });
      } catch {
        setSnackbar({ open: true, message: 'Impossible de copier. URL: ' + url.substring(0, 50) + '...' });
      }
      document.body.removeChild(textArea);
    }
  }, [getCurrentState]);

  // Import depuis annonce (leboncoin, SeLoger, etc.)
  const handleImportAnnonce = useCallback(async () => {
    if (!importUrl.trim()) {
      setSnackbar({ open: true, message: 'Veuillez entrer une URL' });
      return;
    }
    
    setImportLoading(true);
    
    try {
      // Detect platform and extract info
      const url = importUrl.toLowerCase();
      let extractedData = {};
      
      if (url.includes('leboncoin.fr')) {
        // LeBonCoin - try to fetch and parse
        setSnackbar({ open: true, message: 'Import LeBonCoin: extraction du prix et de la surface...' });
        // Note: In production, this would need a backend proxy due to CORS
        // For now, we'll parse the URL for the ID and show instructions
        const match = importUrl.match(/\/(\d+)\.htm/);
        if (match) {
          setSnackbar({ open: true, message: 'Annonce détectée. Entrez manuellement le prix et la surface depuis l\'annonce.' });
        }
      } else if (url.includes('seloger.com')) {
        setSnackbar({ open: true, message: 'Import SeLoger: extraction du prix et de la surface...' });
      } else if (url.includes('bienici.com')) {
        setSnackbar({ open: true, message: 'Import Bien\'ici: extraction du prix et de la surface...' });
      } else {
        setSnackbar({ open: true, message: 'Plateforme non reconnue. URL supportées: LeBonCoin, SeLoger, Bien\'ici' });
      }
      
      // For a full implementation, you would:
      // 1. Send the URL to a backend endpoint
      // 2. The backend fetches and parses the page
      // 3. Returns extracted data (price, surface, location, etc.)
      // 4. Auto-fill the form fields
      
      // Simulated response for demo
      // In production: const response = await fetch('/api/import-annonce', { method: 'POST', body: JSON.stringify({ url: importUrl }) });
      
    } catch (error) {
      setSnackbar({ open: true, message: 'Erreur lors de l\'import: ' + error.message });
    } finally {
      setImportLoading(false);
      setImportDialogOpen(false);
      setImportUrl('');
    }
  }, [importUrl]);

  // Load from URL params on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.toString()) {
      const state = {};
      params.forEach((value, key) => {
        try {
          state[key] = JSON.parse(value);
        } catch {
          state[key] = isNaN(Number(value)) ? value : Number(value);
        }
      });
      if (Object.keys(state).length > 0) {
        loadState(state);
        // Clear URL params after loading
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [loadState]);

  // Add/remove investors
  const addInvestor = useCallback(() => {
    if (investors.length < 5) {
      const remaining = 100 - investors.reduce((sum, inv) => sum + inv.percent, 0);
      setInvestors([...investors, {
        name: `Investisseur ${investors.length + 1}`,
        percent: Math.max(0, remaining),
        usesCredit: true,
        apport: 0,
        creditAmount: 0,
        creditRate: 3.5,
        creditDuration: 20
      }]);
    }
  }, [investors]);

  const removeInvestor = useCallback((index) => {
    if (investors.length > 2) {
      setInvestors(investors.filter((_, i) => i !== index));
    }
  }, [investors]);

  const updateInvestor = useCallback((index, field, value) => {
    setInvestors(investors.map((inv, i) => 
      i === index ? { ...inv, [field]: value } : inv
    ));
  }, [investors]);

  // Calculations
  const calculations = useMemo(() => {
    // Total investment - frais garantie calculé après montant emprunt
    const fraisNotaireAmount = prixAchat * (fraisNotaire / 100);
    const investissementSansGarantie = prixAchat + fraisNotaireAmount + travaux + fraisAgence + fraisDossier + fraisCourtage;
    
    // Loan amount (subtract subventions and ecoPTZ)
    const montantEmpruntBrut = Math.max(0, investissementSansGarantie - apportPersonnel - subventions - ecoPTZ);
    
    // Frais de garantie basés sur le montant réellement emprunté
    const fraisGarantieAmount = montantEmpruntBrut * (fraisGarantie / 100);
    const investissementTotal = investissementSansGarantie + fraisGarantieAmount;
    
    // Montant emprunt final
    const montantEmprunt = montantEmpruntBrut + fraisGarantieAmount;
    
    // Monthly loan payment (principal + interest)
    const mensualiteCredit = calculateMonthlyPayment(montantEmprunt, tauxInteret, dureeEmprunt);
    
    // Annual borrower insurance
    const assuranceEmprunteurAnnuelle = montantEmprunt * (assuranceEmprunteur / 100);

    // Annual revenue calculation based on rental mode
    let loyerAnnuelBrut, loyerAnnuelNet, chargesSaisonnieres = 0;
    let fraisTurnover = 0; // Frais liés aux changements de locataires

    if (rentalMode === 'classique') {
      // Location nue classique: loyer mensuel * 12, moins vacance
      loyerAnnuelBrut = loyerMensuel * 12;
      const tauxOccupation = (100 - vacanceLocative) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
    } else if (rentalMode === 'meublee') {
      // Location meublée longue durée
      loyerAnnuelBrut = loyerMensuelMeuble * 12;
      const tauxOccupation = (100 - vacanceLocativeMeuble) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
      // Frais de turnover (remise en état à chaque changement)
      fraisTurnover = turnoverMeuble * fraisRemiseMeuble;
    } else if (rentalMode === 'colocation') {
      // Co-location: loyer par chambre * nombre de chambres
      loyerAnnuelBrut = loyerParChambre * nombreChambres * 12;
      const tauxOccupation = (100 - vacanceColocation) / 100;
      loyerAnnuelNet = loyerAnnuelBrut * tauxOccupation;
      // Frais de turnover (par chambre, plus fréquent)
      fraisTurnover = turnoverColocation * fraisRemiseColoc * nombreChambres;
    } else {
      // Location saisonnière: revenu annuel direct moins frais plateformes
      loyerAnnuelBrut = loyerAnnuelSaison;
      // Commission plateforme (appliquée sur le brut)
      const commissionAmount = loyerAnnuelBrut * (commissionPlateforme / 100);
      // Charges spécifiques saisonnier
      chargesSaisonnieres = commissionAmount + fraisMenageAnnuel + fraisLinge;
      // Conciergerie (% du CA)
      if (conciergerie > 0) {
        chargesSaisonnieres += loyerAnnuelBrut * (conciergerie / 100);
      }
      loyerAnnuelNet = loyerAnnuelBrut - chargesSaisonnieres;
    }

    // Common annual charges (charges d'exploitation, SANS assurance emprunteur)
    const chargesAnnuelles = {
      copropriete: chargesCopro * 12,
      taxeFonciere: taxeFonciere,
      assurancePNO: assurancePNO,
      gestion: loyerAnnuelNet * (gestionLocative / 100),
      assuranceGLI: loyerAnnuelNet * (assuranceGLI / 100),
      provisionTravaux: provisionTravaux,
      comptable: comptable,
      CFE: locationType === 'LMNP' ? CFE : 0,
      assuranceEmprunteur: assuranceEmprunteurAnnuelle,
      saisonnieres: chargesSaisonnieres,
      turnover: fraisTurnover,
    };
    // Total charges d'exploitation (sans assurance emprunteur, qui est dans le crédit)
    const totalCharges = chargesAnnuelles.copropriete + chargesAnnuelles.taxeFonciere + 
                         chargesAnnuelles.assurancePNO + chargesAnnuelles.gestion +
                         chargesAnnuelles.assuranceGLI + chargesAnnuelles.provisionTravaux +
                         chargesAnnuelles.comptable + chargesAnnuelles.CFE + chargesAnnuelles.turnover;

    // Yields
    const rendementBrut = (loyerAnnuelBrut / investissementTotal) * 100;
    const rendementNet = ((loyerAnnuelNet - totalCharges) / investissementTotal) * 100;

    // Calcul des intérêts réels de la 1ère année
    let interetsAnnee1 = 0;
    if (montantEmprunt > 0 && tauxInteret > 0) {
      let capitalTemp = montantEmprunt;
      const monthlyRateTemp = tauxInteret / 100 / 12;
      for (let month = 0; month < 12 && capitalTemp > 0; month++) {
        const interetMois = capitalTemp * monthlyRateTemp;
        interetsAnnee1 += interetMois;
        const capitalMois = Math.min(mensualiteCredit - interetMois, capitalTemp);
        capitalTemp = Math.max(0, capitalTemp - capitalMois);
      }
    }

    // Tax calculation based on regime (with fallback for race conditions during state updates)
    const validTaxRegimes = TAX_REGIMES[locationType] || {};
    const regimeConfig = validTaxRegimes[taxRegime] || validTaxRegimes[Object.keys(validTaxRegimes)[0]] || { abatement: 0, threshold: 0 };
    let revenuImposable = loyerAnnuelNet;
    
    if (regimeConfig.abatement > 0) {
      // Check threshold for micro regimes
      if (regimeConfig.threshold && loyerAnnuelBrut > regimeConfig.threshold) {
        // Over threshold, use real regime calculation
        revenuImposable = loyerAnnuelNet - totalCharges;
      } else {
        // Apply abatement
        revenuImposable = loyerAnnuelNet * (1 - regimeConfig.abatement);
      }
    } else {
      // Régime réel: deduct actual charges + intérêts + amortissements
      let amortissementTotal = 0;
      let amortissementBatiment = 0;
      let amortissementMobilier = 0;
      let amortissementTravaux = 0;
      if (depreciationEnabled && locationType === 'LMNP') {
        const effectiveLandValue = landValue > 0 ? landValue : prixAchat * 0.15;
        const buildingValueCalc = buildingValue > 0 ? buildingValue : (prixAchat - effectiveLandValue) * 0.85;
        amortissementBatiment = buildingValueCalc / buildingDepreciationYears;
        amortissementMobilier = furnitureValue / furnitureDepreciationYears;
        if (travaux > 0) {
          amortissementTravaux = travaux / renovationDepreciationYears;
        }
        amortissementTotal = amortissementBatiment + amortissementMobilier + amortissementTravaux;
      }
      const chargesDeductibles = totalCharges + interetsAnnee1 + assuranceEmprunteurAnnuelle + amortissementTotal;
      revenuImposable = loyerAnnuelNet - chargesDeductibles;
    }

    // Déficit BIC/Foncier
    const deficitFiscal = revenuImposable < 0 ? Math.abs(revenuImposable) : 0;
    revenuImposable = Math.max(0, revenuImposable);

    // Estimated tax
    const tauxMarginal = tauxMarginalInput / 100;
    const prelevementsSociaux = 0.172; // 17.2%
    const impotEstime = revenuImposable * (tauxMarginal + prelevementsSociaux);

    // Net-net yield (after tax)
    const revenuNetNet = loyerAnnuelNet - totalCharges - impotEstime;
    const rendementNetNet = (revenuNetNet / investissementTotal) * 100;

    // Cash flow mensuel
    const mensualiteTotale = mensualiteCredit + (assuranceEmprunteurAnnuelle / 12);
    const cashFlowMensuel = (loyerAnnuelNet / 12) - (totalCharges / 12) - mensualiteTotale - (impotEstime / 12);
    
    // Effort d'épargne (monthly savings needed if negative cash flow)
    const effortEpargne = cashFlowMensuel < 0 ? Math.abs(cashFlowMensuel) : 0;

    // Generate evolution data for charts (over the loan duration)
    const evolutionData = [];
    let capitalRestant = montantEmprunt;
    let cashFlowCumule = -apportPersonnel; // Start with negative (money invested)
    const monthlyRate = tauxInteret / 100 / 12;
    const valorisationAnnuelle = 0.02; // 2% annual appreciation assumption
    let valeurBien = prixAchat;

    for (let year = 0; year <= dureeEmprunt; year++) {
      // Calculate loan amortization for this year
      let interetsAnnee = 0;
      let capitalAnnee = 0;
      for (let month = 0; month < 12 && capitalRestant > 0; month++) {
        const interetMois = capitalRestant * monthlyRate;
        const capitalMois = Math.min(mensualiteCredit - interetMois, capitalRestant);
        interetsAnnee += interetMois;
        capitalAnnee += capitalMois;
        capitalRestant = Math.max(0, capitalRestant - capitalMois);
      }

      // Net worth = property value - remaining loan
      const patrimoineNet = valeurBien - capitalRestant;
      
      // Cumulative cash flow
      if (year > 0) {
        const cashFlowAnnuel = (loyerAnnuelNet - totalCharges - impotEstime) - (mensualiteTotale * 12);
        cashFlowCumule += cashFlowAnnuel;
      }

      evolutionData.push({
        annee: year,
        patrimoineNet: Math.round(patrimoineNet),
        capitalRestant: Math.round(capitalRestant),
        valeurBien: Math.round(valeurBien),
        cashFlowCumule: Math.round(cashFlowCumule),
        interetsAnnee: Math.round(interetsAnnee),
        capitalAnnee: Math.round(capitalAnnee),
      });

      // Property appreciation for next year
      valeurBien *= (1 + valorisationAnnuelle);
    }

    // Multi-investor breakdown
    const investorBreakdown = investors.map((inv) => {
      const pct = inv.percent / 100;
      const partInvestissement = investissementTotal * pct;
      
      if (inv.usesCredit !== false) {
        const invApport = inv.apport || 0;
        const invCredit = inv.creditAmount || 0;
        const invRate = inv.creditRate || tauxInteret;
        const invDuration = inv.creditDuration || dureeEmprunt;
        
        let invMensualite = 0;
        if (invCredit > 0 && invDuration > 0) {
          if (invRate > 0) {
            const invMonthlyRate = invRate / 100 / 12;
            const numPayments = invDuration * 12;
            invMensualite = (invCredit * invMonthlyRate * Math.pow(1 + invMonthlyRate, numPayments)) /
              (Math.pow(1 + invMonthlyRate, numPayments) - 1);
          } else {
            invMensualite = invCredit / (invDuration * 12);
          }
        }
        
        const invCharges = totalCharges * pct;
        const invLoyer = loyerAnnuelNet * pct;
        const invCashFlowAnnuel = invLoyer - invCharges - (invMensualite * 12);
        
        return {
          name: inv.name,
          percent: inv.percent,
          apport: invApport,
          credit: invCredit,
          mensualite: invMensualite,
          investissement: partInvestissement,
          loyerAnnuel: invLoyer,
          chargesAnnuelles: invCharges,
          cashFlowMensuel: invCashFlowAnnuel / 12,
          cashFlowAnnuel: invCashFlowAnnuel,
          impotEstime: impotEstime * pct,
          usesCredit: true,
        };
      } else {
        const invApport = partInvestissement;
        const invCharges = totalCharges * pct;
        const invLoyer = loyerAnnuelNet * pct;
        const invCashFlowAnnuel = invLoyer - invCharges;
        
        return {
          name: inv.name,
          percent: inv.percent,
          apport: invApport,
          credit: 0,
          mensualite: 0,
          investissement: partInvestissement,
          loyerAnnuel: invLoyer,
          chargesAnnuelles: invCharges,
          cashFlowMensuel: invCashFlowAnnuel / 12,
          cashFlowAnnuel: invCashFlowAnnuel,
          impotEstime: impotEstime * pct,
          usesCredit: false,
        };
      }
    });

    // Price per m²
    const prixM2 = surface > 0 ? prixAchat / surface : 0;
    
    // Resale calculations
    const fraisRevente = prixRevente * (fraisReventePercent / 100);
    const plusValueBrute = prixRevente - prixAchat - travaux;
    const plusValueNette = plusValueBrute - fraisRevente;
    const cashFlowCumuleRevente = cashFlowMensuel * 12 * anneeRevente;
    const gainTotalRevente = plusValueNette + cashFlowCumuleRevente;
    
    // Capital restant à l'année de revente
    let capitalRestantRevente = montantEmprunt;
    const monthlyRateRevente = tauxInteret / 100 / 12;
    for (let year = 0; year < anneeRevente; year++) {
      for (let month = 0; month < 12 && capitalRestantRevente > 0; month++) {
        const interetMois = capitalRestantRevente * monthlyRateRevente;
        const capitalMois = Math.min(mensualiteCredit - interetMois, capitalRestantRevente);
        capitalRestantRevente = Math.max(0, capitalRestantRevente - capitalMois);
      }
    }
    const patrimoineNetRevente = prixRevente - capitalRestantRevente - fraisRevente;

    // TRI et VAN calculations
    const cashFlowAnnuel = cashFlowMensuel * 12;
    const cashFlows = generateCashFlows(investissementTotal, cashFlowAnnuel, prixRevente, fraisReventePercent, anneeRevente, apportPersonnel);
    const tri = calculateIRR(cashFlows);
    const van = calculateNPV(cashFlows, 0.03); // VAN avec taux d'actualisation de 3%
    
    // Durée de détention optimale (TRI max sur 5-25 ans)
    let dureeOptimale = anneeRevente;
    let triMax = tri;
    const dureeOptimaleData = [];
    for (let annees = 5; annees <= 25; annees++) {
      const valorisation = Math.pow(1.02, annees); // 2% annual appreciation
      const prixReventeTest = prixAchat * valorisation;
      const cfTest = generateCashFlows(investissementTotal, cashFlowAnnuel, prixReventeTest, fraisReventePercent, annees, apportPersonnel);
      const triTest = calculateIRR(cfTest);
      dureeOptimaleData.push({ annees, tri: triTest, prixRevente: prixReventeTest });
      if (triTest > triMax) {
        triMax = triTest;
        dureeOptimale = annees;
      }
    }

    // Stress test scenarios
    const stressTests = {
      base: { tri, van, cashFlowMensuel },
      tauxPlus1: (() => {
        const newMensualite = calculateMonthlyPayment(montantEmprunt, tauxInteret + 1, dureeEmprunt);
        const newMensualiteTotale = newMensualite + (assuranceEmprunteurAnnuelle / 12);
        const newCashFlow = (loyerAnnuelNet / 12) - (totalCharges / 12) - newMensualiteTotale - (impotEstime / 12);
        const newCashFlows = generateCashFlows(investissementTotal, newCashFlow * 12, prixRevente, fraisReventePercent, anneeRevente, apportPersonnel);
        return { cashFlowMensuel: newCashFlow, tri: calculateIRR(newCashFlows), van: calculateNPV(newCashFlows, 0.03) };
      })(),
      vacanceDouble: (() => {
        const newLoyerNet = rentalMode === 'classique' 
          ? loyerAnnuelBrut * (100 - vacanceLocative * 2) / 100
          : loyerAnnuelNet;
        const newCashFlow = (newLoyerNet / 12) - (totalCharges / 12) - mensualiteTotale - (impotEstime / 12);
        const newCashFlows = generateCashFlows(investissementTotal, newCashFlow * 12, prixRevente, fraisReventePercent, anneeRevente, apportPersonnel);
        return { cashFlowMensuel: newCashFlow, tri: calculateIRR(newCashFlows), van: calculateNPV(newCashFlows, 0.03) };
      })(),
      loyerMoins15: (() => {
        const newLoyerNet = loyerAnnuelNet * 0.85;
        const newCashFlow = (newLoyerNet / 12) - (totalCharges / 12) - mensualiteTotale - (impotEstime / 12);
        const newCashFlows = generateCashFlows(investissementTotal, newCashFlow * 12, prixRevente, fraisReventePercent, anneeRevente, apportPersonnel);
        return { cashFlowMensuel: newCashFlow, tri: calculateIRR(newCashFlows), van: calculateNPV(newCashFlows, 0.03) };
      })(),
    };

    return {
      investissementTotal,
      fraisNotaireAmount,
      fraisGarantieAmount,
      montantEmprunt,
      mensualiteCredit,
      mensualiteTotale,
      assuranceEmprunteurAnnuelle,
      loyerAnnuelBrut,
      loyerAnnuelNet,
      totalCharges,
      chargesAnnuelles,
      chargesSaisonnieres,
      rendementBrut,
      rendementNet,
      rendementNetNet,
      revenuImposable,
      impotEstime,
      cashFlowMensuel,
      effortEpargne,
      investorBreakdown,
      deficitFiscal,
      interetsAnnee1,
      amortissementTotal: depreciationEnabled && locationType === 'LMNP' ? 
        ((buildingValue > 0 ? buildingValue : (prixAchat - (landValue > 0 ? landValue : prixAchat * 0.15)) * 0.85) / buildingDepreciationYears + 
         furnitureValue / furnitureDepreciationYears + 
         (travaux > 0 ? travaux / renovationDepreciationYears : 0)) : 0,
      amortissementBatiment: depreciationEnabled && locationType === 'LMNP' ? 
        (buildingValue > 0 ? buildingValue : (prixAchat - (landValue > 0 ? landValue : prixAchat * 0.15)) * 0.85) / buildingDepreciationYears : 0,
      amortissementMobilier: depreciationEnabled && locationType === 'LMNP' ? 
        furnitureValue / furnitureDepreciationYears : 0,
      amortissementTravaux: depreciationEnabled && locationType === 'LMNP' && travaux > 0 ? 
        travaux / renovationDepreciationYears : 0,
      evolutionData,
      prixM2,
      fraisRevente,
      plusValueBrute,
      plusValueNette,
      cashFlowCumuleRevente,
      gainTotalRevente,
      capitalRestantRevente,
      patrimoineNetRevente,
      // Nouveaux indicateurs
      tri,
      van,
      dureeOptimale,
      triMax,
      dureeOptimaleData,
      stressTests,
    };
  }, [
    prixAchat, fraisNotaire, travaux, fraisAgence, surface, subventions, ecoPTZ,
    loyerMensuel, chargesCopro, taxeFonciere, assurancePNO, gestionLocative, vacanceLocative,
    assuranceGLI, provisionTravaux, comptable, CFE,
    prixRevente, anneeRevente, fraisReventePercent,
    apportPersonnel, tauxInteret, dureeEmprunt,
    fraisDossier, fraisGarantie, fraisCourtage, assuranceEmprunteur,
    locationType, taxRegime, depreciationEnabled, buildingValue, landValue, furnitureValue,
    buildingDepreciationYears, furnitureDepreciationYears, renovationDepreciationYears, tauxMarginalInput,
    rentalMode, loyerAnnuelSaison, commissionPlateforme, fraisMenageAnnuel,
    fraisLinge, conciergerie, investors,
    loyerMensuelMeuble, vacanceLocativeMeuble, turnoverMeuble, fraisRemiseMeuble,
    nombreChambres, loyerParChambre, vacanceColocation, turnoverColocation, fraisRemiseColoc,
  ]);

  // Export PDF (doit être après calculations)
  const handleExportPDF = useCallback(() => {
    const printContent = `
      <html>
        <head>
          <title>${projectName || 'Simulation Immobilière'}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; }
            h1 { color: #1976d2; border-bottom: 2px solid #1976d2; padding-bottom: 10px; }
            h2 { color: #333; margin-top: 30px; }
            .section { margin: 20px 0; padding: 20px; background: #f5f5f5; border-radius: 8px; }
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
            .metric { padding: 15px; background: white; border-radius: 8px; border-left: 4px solid #1976d2; }
            .metric-label { font-size: 12px; color: #666; margin-bottom: 5px; }
            .metric-value { font-size: 20px; font-weight: bold; color: #1976d2; }
            .metric-subtitle { font-size: 11px; color: #999; margin-top: 5px; }
            .positive { color: #2e7d32; border-color: #2e7d32; }
            .negative { color: #d32f2f; border-color: #d32f2f; }
            .warning { color: #ed6c02; border-color: #ed6c02; }
            table { width: 100%; border-collapse: collapse; margin: 15px 0; }
            th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
            th { background: #f5f5f5; }
            .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <h1>🏠 ${projectName || 'Simulation Immobilière'}</h1>
          ${projectAddress ? `<p>📍 ${projectAddress}</p>` : ''}
          <p>Généré le ${new Date().toLocaleDateString('fr-FR')}</p>
          
          <h2>${t('simulateur.pdf.investmentSummary')}</h2>
          <div class="section">
            <div class="grid">
              <div class="metric"><div class="metric-label\">{t('simulateur.projectList.purchasePrice')}</div><div class="metric-value">${formatCurrency(prixAchat)}</div></div>
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.surface')}</div><div class="metric-value">${surface} m²</div><div class="metric-subtitle">${formatCurrency(calculations.prixM2)}/m²</div></div>
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.totalInvestment')}</div><div class="metric-value">${formatCurrency(calculations.investissementTotal)}</div></div>
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.downPayment')}</div><div class="metric-value">${formatCurrency(apportPersonnel)}</div></div>
            </div>
          </div>
          
          <h2>${t('simulateur.pdf.profitabilityIndicators')}</h2>
          <div class="section">
            <div class="grid">
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.grossYield')}</div><div class="metric-value">${formatPercent(calculations.rendementBrut)}</div></div>
              <div class="metric"><div class="metric-label\">{t('simulateur.projectList.netYield')}</div><div class="metric-value">${formatPercent(calculations.rendementNet)}</div></div>
              <div class="metric ${calculations.rendementNetNet >= 0 ? 'positive' : 'negative'}"><div class="metric-label">${t('simulateur.pdf.netNetYield')}</div><div class="metric-value">${formatPercent(calculations.rendementNetNet)}</div><div class="metric-subtitle">${t('simulateur.pdf.afterTaxes')}</div></div>
              <div class="metric ${calculations.tri >= tauxInteret ? 'positive' : 'warning'}"><div class="metric-label">TRI</div><div class="metric-value">${formatPercent(calculations.tri || 0)}</div><div class="metric-subtitle">Sur ${anneeRevente} ans</div></div>
            </div>
          </div>
          
          <h2{t('simulateur.ui.cashflow')}</h2>
          <div class="section">
            <div class="grid">
              <div class="metric ${calculations.cashFlowMensuel >= 0 ? 'positive' : 'negative'}"><div class="metric-label\">{t('simulateur.projectList.monthlyCashflow')}</div><div class="metric-value">${formatCurrency(calculations.cashFlowMensuel)}</div></div>
              <div class="metric warning"><div class="metric-label">${t('simulateur.pdf.monthlyPayment')}</div><div class="metric-value">${formatCurrency(calculations.mensualiteTotale)}</div></div>
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.annualNetRent')}</div><div class="metric-value">${formatCurrency(calculations.loyerAnnuelNet)}</div></div>
              <div class="metric warning"><div class="metric-label">${t('simulateur.pdf.annualCharges')}</div><div class="metric-value">${formatCurrency(calculations.totalCharges)}</div></div>
            </div>
          </div>
          
          <h2{t('simulateur.ui.financing')}</h2>
          <div class="section">
            <table>
              <tr><th>${t('simulateur.pdf.loanAmount')}</th><td>${formatCurrency(calculations.montantEmprunt)}</td></tr>
              <tr><th>${t('simulateur.pdf.interestRate')}</th><td>${tauxInteret}%</td></tr>
              <tr><th>${t('simulateur.pdf.duration')}</th><td>${dureeEmprunt} ans</td></tr>
              <tr><th>Mensualité (hors assurance)</th><td>${formatCurrency(calculations.mensualiteCredit)}</td></tr>
              <tr><th>${t('simulateur.pdf.borrowerInsurance')}</th><td>${formatCurrency(calculations.assuranceEmprunteurAnnuelle)}/an</td></tr>
            </table>
          </div>
          
          <h2>Simulation revente (à ${anneeRevente} ans)</h2>
          <div class="section">
            <div class="grid">
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.resalePrice')}</div><div class="metric-value">${formatCurrency(prixRevente)}</div></div>
              <div class="metric ${calculations.plusValueNette >= 0 ? 'positive' : 'negative'}"><div class="metric-label">${t('simulateur.pdf.netCapitalGain')}</div><div class="metric-value">${formatCurrency(calculations.plusValueNette)}</div></div>
              <div class="metric ${calculations.gainTotalRevente >= 0 ? 'positive' : 'negative'}"><div class="metric-label">${t('simulateur.pdf.totalGain')}</div><div class="metric-value">${formatCurrency(calculations.gainTotalRevente)}</div></div>
              <div class="metric"><div class="metric-label">${t('simulateur.pdf.optimalDuration')}</div><div class="metric-value">${calculations.dureeOptimale} ans</div><div class="metric-subtitle">TRI max: ${formatPercent(calculations.triMax || 0)}</div></div>
            </div>
          </div>
          
          <div class="footer">
            <p>Document généré par le Simulateur Immobilier</p>
            <p>⚠️ Ces calculs sont des estimations. Consultez un professionnel pour valider votre projet.</p>
          </div>
        </body>
      </html>
    `;
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.print();
    };
  }, [projectName, projectAddress, prixAchat, surface, apportPersonnel, tauxInteret, dureeEmprunt, anneeRevente, prixRevente, calculations]);

  // Handle location type change
  const handleLocationTypeChange = useCallback((event) => {
    const newType = event.target.value;
    setLocationType(newType);
    // Reset to first regime for new location type
    setTaxRegime(newType === 'LOCATION_NUE' ? 'MICRO_FONCIER' : 'MICRO_BIC');
  }, []);

  const baseUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin.replace(/\/+$/, '');
    }
    return 'http://localhost:3000';
  }, []);
  
  const canonicalUrl = `${baseUrl}/simulateur`;
  const pageTitle = t('simulateur.meta.title');
  const pageDescription = t('simulateur.meta.description');

  const structuredData = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: pageTitle,
    description: pageDescription,
    url: canonicalUrl,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'EUR',
    },
    inLanguage: 'fr',
  }), [pageTitle, pageDescription, canonicalUrl]);

  // Show loading spinner while auth is being verified
  if (authLoading) {
    return (
      <MainLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Projects List View
  const renderProjectsView = () => (
    <Box sx={{ py: { xs: 3, md: 5 }, maxWidth: 1200, mx: 'auto', px: 2 }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          {t('simulateur.messages.myProjects')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          {t('simulateur.messages.manageSimulations')}
        </Typography>
        <Button
          variant="contained"
          size="large"
          startIcon={<AddIcon />}
          onClick={() => setCreateDialogOpen(true)}
          sx={{ px: 4, py: 1.5 }}
        >
          {t("simulateur.ui.newProject")}
        </Button>
      </Box>

      {projectsLoading ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography color="text.secondary">{t("common.loading")}</Typography>
        </Box>
      ) : projects.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 3 }}>
          <Home sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            {t('simulateur.messages.noProjects')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {t('simulateur.messages.createFirstProject')}
          </Typography>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Créer mon premier projet
          </Button>
        </Paper>
      ) : (
        <>
          {/* Comparison bar */}
          {projectsToCompare.length > 0 && (
            <Paper 
              sx={{ 
                p: 2, 
                mb: 3, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                bgcolor: 'secondary.50',
                borderRadius: 2
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CompareIcon color="secondary" />
                <Typography variant="body2">
                  {t('simulateur.ui.projectsSelectedForComparison', { count: projectsToCompare.length })}
                </Typography>
                {projectsToCompare.map(p => (
                  <Chip 
                    key={p.id} 
                    label={p.name} 
                    size="small" 
                    onDelete={() => toggleProjectForCompare(p)}
                    color="secondary"
                  />
                ))}
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button 
                  size="small" 
                  onClick={() => setProjectsToCompare([])}
                >
                  Annuler
                </Button>
                <Button 
                  variant="contained" 
                  color="secondary"
                  size="small"
                  disabled={projectsToCompare.length !== 2}
                  onClick={handleStartComparison}
                  startIcon={<CompareIcon />}
                >
                  Comparer
                </Button>
              </Box>
            </Paper>
          )}

          <Grid container spacing={3}>
            {projects.map((proj) => {
              const metrics = calculateProjectMetrics(proj.data);
              const isSelectedForCompare = projectsToCompare.some(p => p.id === proj.id);
              return (
                <Grid item xs={12} sm={6} md={4} key={proj.id}>
                  <Card 
                    sx={{ 
                      borderRadius: 3, 
                      height: '100%',
                      border: isSelectedForCompare ? '2px solid' : '1px solid',
                      borderColor: isSelectedForCompare ? 'secondary.main' : 'divider',
                      transition: 'all 0.2s',
                      '&:hover': { boxShadow: 4 }
                    }}
                  >
                    <CardContent sx={{ p: 3 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="h6" fontWeight={600} noWrap>
                            {proj.name}
                          </Typography>
                          {proj.address && (
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {proj.address}
                            </Typography>
                          )}
                        </Box>
                        <IconButton 
                          size="small" 
                          onClick={(e) => { e.stopPropagation(); setProjectToDelete(proj); setDeleteConfirmOpen(true); }}
                          sx={{ color: 'error.main' }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>

                      {metrics && (
                        <Box sx={{ mb: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.projectList.purchasePrice')}</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatCurrency(proj.data?.prixAchat || 0)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.projectList.netYield')}</Typography>
                            <Typography variant="body2" fontWeight={600} color="primary.main">{formatPercent(metrics.rendementNet)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.projectList.monthlyCashflow')}</Typography>
                            <Typography variant="body2" fontWeight={600} color={metrics.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                              {formatCurrency(metrics.cashFlowMensuel)}
                            </Typography>
                          </Box>
                        </Box>
                      )}

                      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 2 }}>
                        {t('simulateur.ui.modifiedOn')} {proj.date}
                      </Typography>

                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button 
                          variant="contained" 
                          fullWidth
                          onClick={() => handleSelectProject(proj)}
                        >
                          {t("common.open")}
                        </Button>
                        <Tooltip title={isSelectedForCompare ? t('simulateur.ui.removeFromCompare') : t('simulateur.ui.addToCompare')}>
                          <IconButton 
                            onClick={(e) => { e.stopPropagation(); toggleProjectForCompare(proj); }}
                            color={isSelectedForCompare ? 'secondary' : 'default'}
                            sx={{ border: '1px solid', borderColor: 'divider' }}
                          >
                            <CompareIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={t("simulateur.ui.duplicateProject")}>
                          <IconButton 
                            onClick={(e) => { e.stopPropagation(); openDuplicateDialog(proj); }}
                            sx={{ border: "1px solid", borderColor: "divider" }}
                          >
                            <CopyIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </>
      )}
    </Box>
  );

  // Comparison View
  const renderCompareView = () => {
    if (projectsToCompare.length !== 2) return null;
    const [proj1, proj2] = projectsToCompare;
    const metrics1 = calculateProjectMetrics(proj1.data);
    const metrics2 = calculateProjectMetrics(proj2.data);
    
    const compareRow = (label, val1, val2, format = 'currency', higherIsBetter = true) => {
      const v1 = typeof val1 === 'number' ? val1 : 0;
      const v2 = typeof val2 === 'number' ? val2 : 0;
      const winner = higherIsBetter ? (v1 > v2 ? 1 : v1 < v2 ? 2 : 0) : (v1 < v2 ? 1 : v1 > v2 ? 2 : 0);
      const formatVal = (v) => format === 'currency' ? formatCurrency(v) : format === 'percent' ? formatPercent(v) : `${v}`;
      
      return (
        <Box sx={{ display: 'flex', py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Box sx={{ flex: 1, textAlign: 'center' }}>
            <Typography variant="body2" fontWeight={winner === 1 ? 700 : 400} color={winner === 1 ? 'success.main' : 'text.primary'}>
              {formatVal(v1)} {winner === 1 && '✓'}
            </Typography>
          </Box>
          <Box sx={{ width: 200, textAlign: 'center', bgcolor: 'grey.50', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
          </Box>
          <Box sx={{ flex: 1, textAlign: 'center' }}>
            <Typography variant="body2" fontWeight={winner === 2 ? 700 : 400} color={winner === 2 ? 'success.main' : 'text.primary'}>
              {formatVal(v2)} {winner === 2 && '✓'}
            </Typography>
          </Box>
        </Box>
      );
    };

    return (
      <Box sx={{ py: { xs: 3, md: 5 }, maxWidth: 1000, mx: 'auto', px: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
          <Button startIcon={<CloseIcon />} onClick={handleBackToProjects}>
            Retour
          </Button>
          <Typography variant="h5" fontWeight={700}>
            {t('simulateur.ui.projectComparison')}
          </Typography>
        </Box>

        <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
          {/* Headers */}
          <Box sx={{ display: 'flex', bgcolor: 'primary.main', color: 'white', py: 2 }}>
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="h6" fontWeight={600}>{proj1.name}</Typography>
              {proj1.address && <Typography variant="caption">{proj1.address}</Typography>}
            </Box>
            <Box sx={{ width: 200 }} />
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="h6" fontWeight={600}>{proj2.name}</Typography>
              {proj2.address && <Typography variant="caption">{proj2.address}</Typography>}
            </Box>
          </Box>

          <Box sx={{ p: 2 }}>
            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, mt: 1 }}>{t('simulateur.ui.acquisition')}</Typography>
            {compareRow('Prix d\'achat', proj1.data?.prixAchat, proj2.data?.prixAchat, 'currency', false)}
            {compareRow(t('simulateur.comparison.surface'), proj1.data?.surface, proj2.data?.surface, 'number', true)}
            {compareRow(t('simulateur.comparison.pricePerSqm'), metrics1?.prixM2, metrics2?.prixM2, 'currency', false)}
            {compareRow(t('simulateur.comparison.totalInvestment'), metrics1?.investissementTotal, metrics2?.investissementTotal, 'currency', false)}

            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, mt: 3 }}>{t('simulateur.ui.financing')}</Typography>
            {compareRow(t('simulateur.comparison.downPayment'), proj1.data?.apportPersonnel, proj2.data?.apportPersonnel, 'currency', false)}
            {compareRow(t('simulateur.comparison.loanAmount'), metrics1?.montantEmprunt, metrics2?.montantEmprunt, 'currency', false)}
            {compareRow(t('simulateur.comparison.monthlyPayment'), metrics1?.mensualiteTotale, metrics2?.mensualiteTotale, 'currency', false)}

            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, mt: 3 }}>{t('simulateur.ui.yields')}</Typography>
            {compareRow(t('simulateur.comparison.grossYield'), metrics1?.rendementBrut, metrics2?.rendementBrut, 'percent', true)}
            {compareRow(t('simulateur.comparison.netYield'), metrics1?.rendementNet, metrics2?.rendementNet, 'percent', true)}

            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, mt: 3 }}>{t('simulateur.ui.cashflow')}</Typography>
            {compareRow(t('simulateur.comparison.monthlyCashflow'), metrics1?.cashFlowMensuel, metrics2?.cashFlowMensuel, 'currency', true)}
            {compareRow(t('simulateur.comparison.annualCashflow'), metrics1?.cashFlowAnnuel, metrics2?.cashFlowAnnuel, 'currency', true)}

            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1, mt: 3 }}>{t('simulateur.ui.resaleAfterYears', { years: proj1.data?.anneeRevente || 10 })}</Typography>
            {compareRow(t('simulateur.comparison.netCapitalGain'), metrics1?.plusValueNette, metrics2?.plusValueNette, 'currency', true)}
            {compareRow(t('simulateur.results.cumulativeCashflow'), metrics1?.cashFlowCumule, metrics2?.cashFlowCumule, 'currency', true)}
            {compareRow(t('simulateur.comparison.totalGain'), metrics1?.gainTotal, metrics2?.gainTotal, 'currency', true)}
          </Box>
        </Paper>
      </Box>
    );
  };

  return (
    <MainLayout navbarVariant="landing">
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="keywords" content="simulateur rendement locatif, calcul rentabilité immobilier, investissement locatif, rendement brut net, cash flow immobilier" />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={pageDescription} />
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      </Helmet>

      {/* Create Project Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t("simulateur.dialogs.createProject")}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label={t('simulateur.labels.projectNameRequired')}
            fullWidth
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            placeholder="Ex: Appartement T3 Rennes Centre"
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label={t('simulateur.labels.addressOptional')}
            fullWidth
            value={newProjectAddress}
            onChange={(e) => setNewProjectAddress(e.target.value)}
            placeholder="Ex: 12 rue de la Paix, 35000 Rennes"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreateDialogOpen(false)}>{t('simulateur.buttons.cancel')}</Button>
          <Button 
            variant="contained" 
            onClick={handleCreateProject}
            disabled={!newProjectName.trim()}
          >
            Créer et commencer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
        <DialogTitle>{t('simulateur.dialogs.deleteConfirmTitle')}</DialogTitle>
        <DialogContent>
          <Typography>
            Êtes-vous sûr de vouloir supprimer le projet <strong>{projectToDelete?.name}</strong> ?
            Cette action est irréversible.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>{t('simulateur.buttons.cancel')}</Button>
          <Button variant="contained" color="error" onClick={handleDeleteProject}>
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Duplicate Project */}
      <Dialog open={duplicateDialogOpen} onClose={() => setDuplicateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('simulateur.dialogs.duplicateProject')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t('simulateur.dialogs.duplicateDescription')}
          </Typography>
          <TextField
            autoFocus
            fullWidth
            label={t('simulateur.labels.projectName')}
            value={duplicateName}
            onChange={(e) => setDuplicateName(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDuplicateDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={handleDuplicateProject} disabled={!duplicateName.trim()}>
            {t('simulateur.buttons.duplicate')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Import Annonce */}
      <Dialog open={importDialogOpen} onClose={() => setImportDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <LinkIcon color="primary" />
          {t('simulateur.dialogs.importAnnouncement')}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Collez l'URL d'une annonce pour pré-remplir les informations du bien.
            Plateformes supportées : LeBonCoin, SeLoger, Bien'ici
          </Typography>
          <TextField
            fullWidth
            label={t('simulateur.labels.announcementUrl')}
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="https://www.leboncoin.fr/ventes_immobilieres/..."
            disabled={importLoading}
            sx={{ mt: 1 }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
            ⚠️ Note : L'extraction automatique est limitée. Les données extraites devront être vérifiées.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportDialogOpen(false)} disabled={importLoading}>
            Annuler
          </Button>
          <Button 
            variant="contained" 
            onClick={handleImportAnnonce}
            disabled={importLoading || !importUrl.trim()}
          >
            {importLoading ? t('simulateur.buttons.importing') : t('simulateur.buttons.import')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Negotiation Letter Dialog */}
      <NegotiationLetterDialog
        open={negoDialogOpen}
        onClose={() => setNegoDialogOpen(false)}
        simulation={{
          address: projectAddress || projectName,
          price: prixAchat,
          notaryFees: fraisNotaire,
          workCost: travaux,
          netYield: calculations?.rendementNet || 0,
          grossYield: calculations?.rendementBrut || 0,
          monthlyRent: loyerMensuel,
          annualCharges: calculations?.totalCharges || 0,
        }}
      />

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        message={snackbar.message}
      />

      {/* Render view based on viewMode */}
      {viewMode === 'projects' && renderProjectsView()}
      {viewMode === 'compare' && renderCompareView()}
      {viewMode === 'simulator' && (
        <Box sx={{ py: { xs: 3, md: 5 } }}>
          {/* Simulator Header with back button */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, px: 2 }}>
            <Button 
              startIcon={<CloseIcon />} 
              onClick={handleBackToProjects}
              variant="outlined"
              size="small"
            >
              Mes projets
            </Button>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h5" fontWeight={700}>
                {projectName || 'Projet sans nom'}
              </Typography>
              {projectAddress && (
                <Typography variant="body2" color="text.secondary">
                  <LocationOn sx={{ fontSize: 14, verticalAlign: 'middle', mr: 0.5 }} />
                  {projectAddress}
                </Typography>
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Tooltip title={t('simulateur.buttons.importAnnouncement')}>
                <IconButton size="small" onClick={() => setImportDialogOpen(true)}>
                  <LinkIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('simulateur.buttons.exportPdf')}>
                <IconButton size="small" onClick={handleExportPDF}>
                  <PdfIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('simulateur.buttons.copyLink')}>
                <IconButton size="small" onClick={handleCopyLink}>
                  <CopyIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('simulateur.buttons.negotiationLetter')}>
                <IconButton size="small" onClick={() => setNegoDialogOpen(true)}>
                  <EmailIcon />
                </IconButton>
              </Tooltip>
              {isSaving && (
                <Chip label={t('simulateur.messages.saving')} size="small" color="warning" />
              )}
              {!isSaving && hasUnsavedChanges && (
                <Chip label={t('simulateur.messages.unsavedChanges')} size="small" color="warning" variant="outlined" />
              )}
              {!isSaving && !hasUnsavedChanges && lastSaved && (
                <Chip 
                  label={`Sauvegardé à ${lastSaved.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`} 
                  size="small" 
                  color="success" 
                  variant="outlined" 
                />
              )}
            </Box>
          </Box>

          <Grid container spacing={3}>
            {/* Inputs - Full width below results */}
            <Grid item xs={12} sx={{ order: 2 }}>
              {/* Project Info Section - always visible */}
              <InputSection
                title={t('simulateur.sections.projectInfo')}
                icon={<LocationOn color="primary" />}
              >
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label={t('simulateur.labels.projectName')}
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Ex: Maison Ambon"
                      size="small"
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label={t('simulateur.labels.address')}
                      value={projectAddress}
                      onChange={(e) => setProjectAddress(e.target.value)}
                      placeholder="Ex: 12 rue de la Mer, 56190 Ambon"
                      size="small"
                    />
                  </Grid>
                </Grid>
              </InputSection>

              {/* Tabs Navigation */}
              <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                <Tabs 
                  value={activeTab} 
                  onChange={(e, v) => setActiveTab(v)}
                  variant="scrollable"
                  scrollButtons="auto"
                >
                  <Tab label={t('simulateur.tabs.acquisition')} />
                  <Tab label={t('simulateur.tabs.revenus')} />
                  <Tab label={t('simulateur.tabs.financement')} />
                  <Tab label={t('simulateur.tabs.coinvestissement')} />
                  <Tab label={t('simulateur.tabs.fiscalite')} />
                  <Tab label={t('simulateur.tabs.revente')} />
                  <Tab label={t('simulateur.tabs.stressTest')} />
                  <Tab label={t('simulateur.tabs.visitesDocs')} />
                </Tabs>
              </Box>

              {/* Tab 0: Acquisition */}
              {activeTab === 0 && (
              <InputSection
                title={t('simulateur.sections.acquisition')}
                icon={<Home color="primary" />}
              >
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <NumericInput
                      label={t('simulateur.fields.prixAchat')}
                      value={prixAchat}
                    onChange={setPrixAchat}
                    suffix="€"
                    step={1000}
                    tooltip={t('simulateur.tooltips.purchasePrice')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.surface')}
                    value={surface}
                    onChange={setSurface}
                    suffix="m²"
                    step={5}
                    min={1}
                    tooltip={t('simulateur.tooltips.surface')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2" color="text.secondary">{t('simulateur.ui.pricePerSqm')}</Typography>
                      <Tooltip title="Calcul : Prix d'achat ÷ Surface. Permet de comparer avec les prix du marché local." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                      </Tooltip>
                    </Box>
                    <TextField
                      fullWidth
                      value={formatCurrency(calculations.prixM2)}
                      InputProps={{ readOnly: true }}
                      variant="outlined"
                      size="small"
                      sx={{ '& .MuiInputBase-input': { fontWeight: 600 } }}
                    />
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.fraisNotaire')}
                    value={fraisNotaire}
                    onChange={setFraisNotaire}
                    suffix="%"
                    step={0.1}
                    max={15}
                    tooltip={t('simulateur.tooltips.notaryFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.travaux')}
                    value={travaux}
                    onChange={setTravaux}
                    suffix="€"
                    step={500}
                    tooltip={t('simulateur.tooltips.renovation')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.agencyFees')}
                    value={fraisAgence}
                    onChange={setFraisAgence}
                    suffix="€"
                    step={500}
                    tooltip={t('simulateur.tooltips.agencyFeesLong')}
                  />
                </Grid>
                
                {/* Subventions Section */}
                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">{t('simulateur.sections.subsidiesAndAids')}</Typography>
                    <Tooltip title="Ces aides réduisent le montant à emprunter. Elles sont déduites de l'investissement total pour calculer le prêt bancaire." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.subsidies')}
                    value={subventions}
                    onChange={setSubventions}
                    suffix="€"
                    step={500}
                    tooltip={t('simulateur.tooltips.subsidiesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.ecoPTZ')}
                    value={ecoPTZ}
                    onChange={setEcoPTZ}
                    suffix="€"
                    step={1000}
                    tooltip={t('simulateur.tooltips.ecoPTZLong')}
                  />
                </Grid>
              </Grid>
            </InputSection>
              )}

              {/* Tab 1: Revenus */}
              {activeTab === 1 && (
            <InputSection
              title={t('simulateur.sections.revenus')}
              icon={<Euro color="success" />}
            >
              <Grid container spacing={2}>
                {/* Rental Mode Toggle */}
                <Grid item xs={12}>
                  <FormControl component="fieldset">
                    <Typography variant="body2" fontWeight={500} gutterBottom>
                      Type de location
                    </Typography>
                    <RadioGroup
                      row
                      value={rentalMode}
                      onChange={(e) => setRentalMode(e.target.value)}
                      sx={{ flexWrap: 'wrap' }}
                    >
                      <FormControlLabel
                        value="classique"
                        control={<Radio size="small" />}
                        label={t('simulateur.labels.unfurnishedRental')}
                      />
                      <FormControlLabel
                        value="meublee"
                        control={<Radio size="small" />}
                        label={t('simulateur.labels.furnishedLongTerm')}
                      />
                      <FormControlLabel
                        value="colocation"
                        control={<Radio size="small" />}
                        label={t('simulateur.labels.colocation')}
                      />
                      <FormControlLabel
                        value="saisonniere"
                        control={<Radio size="small" />}
                        label={t('simulateur.labels.seasonal')}
                      />
                    </RadioGroup>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                </Grid>

                {/* Classic Rental Fields */}
                {rentalMode === 'classique' && (
                  <>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.monthlyRent')}
                        value={loyerMensuel}
                        onChange={setLoyerMensuel}
                        suffix="€/mois"
                        step={50}
                        tooltip={t('simulateur.tooltips.monthlyRentLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                          <Typography variant="body2">{t("simulateur.sliders.vacancyRate", { value: vacanceLocative })}</Typography>
                          <Tooltip title="Période sans locataire (déménagement, recherche, travaux). Moyenne France : 4-8%. Zones tendues : 2-4%. Zones rurales : 8-12%." arrow placement="top">
                            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                          </Tooltip>
                        </Box>
                        <Slider
                          value={vacanceLocative}
                          onChange={(_, v) => setVacanceLocative(v)}
                          min={0}
                          max={20}
                          step={1}
                          valueLabelDisplay="auto"
                          valueLabelFormat={(v) => `${v}%`}
                        />
                      </Box>
                    </Grid>
                  </>
                )}

                {/* Meublée Longue Durée Fields */}
                {rentalMode === 'meublee' && (
                  <>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.monthlyRentFurnished')}
                        value={loyerMensuelMeuble}
                        onChange={setLoyerMensuelMeuble}
                        suffix="€/mois"
                        step={50}
                        tooltip={t('simulateur.tooltips.monthlyRentFurnishedLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                          <Typography variant="body2">{t("simulateur.sliders.vacancyRate", { value: vacanceLocativeMeuble })}</Typography>
                          <Tooltip title="Période sans locataire. Plus élevée qu'en location nue car baux plus courts (1 an, 9 mois étudiants). Moyenne : 6-10%." arrow placement="top">
                            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                          </Tooltip>
                        </Box>
                        <Slider
                          value={vacanceLocativeMeuble}
                          onChange={(_, v) => setVacanceLocativeMeuble(v)}
                          min={0}
                          max={25}
                          step={1}
                          valueLabelDisplay="auto"
                          valueLabelFormat={(v) => `${v}%`}
                        />
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.tenantTurnover')}
                        value={turnoverMeuble}
                        onChange={setTurnoverMeuble}
                        suffix="/an"
                        step={0.5}
                        min={0}
                        max={4}
                        tooltip={t('simulateur.tooltips.tenantTurnoverLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.refurbishmentCost')}
                        value={fraisRemiseMeuble}
                        onChange={setFraisRemiseMeuble}
                        suffix="€"
                        step={50}
                        tooltip={t('simulateur.tooltips.refurbishmentCostLong')}
                      />
                    </Grid>
                  </>
                )}

                {/* Co-location Fields */}
                {rentalMode === 'colocation' && (
                  <>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.numberOfRooms')}
                        value={nombreChambres}
                        onChange={setNombreChambres}
                        suffix="chambres"
                        step={1}
                        min={2}
                        max={10}
                        tooltip={t('simulateur.tooltips.numberOfRoomsLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.rentPerRoom')}
                        value={loyerParChambre}
                        onChange={setLoyerParChambre}
                        suffix="€/mois"
                        step={25}
                        tooltip={t('simulateur.tooltips.rentPerRoomLong')}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <Alert severity="info" sx={{ mb: 1 }}>
                        <strong>Loyer total: {formatCurrency(loyerParChambre * nombreChambres)}/mois</strong> ({nombreChambres} chambres × {formatCurrency(loyerParChambre)})
                      </Alert>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                          <Typography variant="body2">{t("simulateur.sliders.vacancyRate", { value: vacanceColocation })}</Typography>
                          <Tooltip title="Période moyenne sans locataire par chambre. Plus élevée car turnover fréquent (6-12 mois). Moyenne : 8-15%." arrow placement="top">
                            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                          </Tooltip>
                        </Box>
                        <Slider
                          value={vacanceColocation}
                          onChange={(_, v) => setVacanceColocation(v)}
                          min={0}
                          max={30}
                          step={1}
                          valueLabelDisplay="auto"
                          valueLabelFormat={(v) => `${v}%`}
                        />
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.turnoverPerRoom')}
                        value={turnoverColocation}
                        onChange={setTurnoverColocation}
                        suffix="/an"
                        step={0.5}
                        min={0}
                        max={4}
                        tooltip={t('simulateur.tooltips.turnoverPerRoomLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <NumericInput
                        label={t('simulateur.labels.refurbishmentPerRoom')}
                        value={fraisRemiseColoc}
                        onChange={setFraisRemiseColoc}
                        suffix="€"
                        step={25}
                        tooltip={t('simulateur.tooltips.refurbishmentPerRoomLong')}
                      />
                    </Grid>
                  </>
                )}

                {/* Seasonal Rental Fields */}
                {rentalMode === 'saisonniere' && (
                  <>
                    <Grid item xs={12}>
                      <NumericInput
                        label={t('simulateur.labels.annualGrossRent')}
                        value={loyerAnnuelSaison}
                        onChange={setLoyerAnnuelSaison}
                        suffix="€/an"
                        step={500}
                        tooltip={t('simulateur.tooltips.annualGrossRentLong')}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1, mb: 0.5 }}>
                        <Typography variant="subtitle2" color="text.secondary">{t('simulateur.sections.seasonalSpecificFees')}</Typography>
                        <Tooltip title="Ces frais sont déduits des revenus bruts pour obtenir le revenu net. La taxe de séjour n'est pas incluse car c'est une charge récupérable sur le voyageur." arrow placement="top">
                          <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                        </Tooltip>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                          <Typography variant="body2">{t("simulateur.sliders.platformCommission", { value: commissionPlateforme })}</Typography>
                          <Tooltip title="Commission prélevée par la plateforme de réservation. Airbnb : ~15% (hôte). Booking : 15-18%. Abritel : 8%. Direct : 0%." arrow placement="top">
                            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                          </Tooltip>
                        </Box>
                        <Slider
                          value={commissionPlateforme}
                          onChange={(_, v) => setCommissionPlateforme(v)}
                          min={0}
                          max={25}
                          step={1}
                          valueLabelDisplay="auto"
                          valueLabelFormat={(v) => `${v}%`}
                          marks={[
                            { value: 0, label: 'Direct' },
                            { value: 15, label: 'Airbnb' },
                            { value: 18, label: 'Booking' },
                          ]}
                        />
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                          <Typography variant="body2">{t("simulateur.sliders.concierge", { value: conciergerie })}</Typography>
                          <Tooltip title="Service de gestion des arrivées/départs, ménage, linge, communication voyageurs. Tarif : 15-25% du CA. 0% si vous gérez vous-même." arrow placement="top">
                            <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                          </Tooltip>
                        </Box>
                        <Slider
                          value={conciergerie}
                          onChange={(_, v) => setConciergerie(v)}
                          min={0}
                          max={30}
                          step={1}
                          valueLabelDisplay="auto"
                          valueLabelFormat={(v) => `${v}%`}
                          marks={[
                            { value: 0, label: 'Géré soi-même' },
                            { value: 20, label: 'Conciergerie' },
                          ]}
                        />
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <NumericInput
                        label={t('simulateur.labels.cleaningAnnual')}
                        value={fraisMenageAnnuel}
                        onChange={setFraisMenageAnnuel}
                        suffix="€/an"
                        step={100}
                        tooltip={t('simulateur.tooltips.cleaningAnnualLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <NumericInput
                        label={t('simulateur.labels.linenConsumables')}
                        value={fraisLinge}
                        onChange={setFraisLinge}
                        suffix="€/an"
                        step={50}
                        tooltip={t('simulateur.tooltips.linenConsumablesLong')}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <NumericInput
                        label={t('simulateur.labels.touristTax')}
                        value={taxeSejour}
                        onChange={setTaxeSejour}
                        suffix="€/an"
                        tooltip={t('simulateur.tooltips.touristTaxLong')}
                      />
                    </Grid>
                  </>
                )}

                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1, mb: 0.5 }}>
                    <Typography variant="subtitle2" color="text.secondary">{t('simulateur.sections.commonCharges')}</Typography>
                    <Tooltip title="Charges récurrentes à payer que le bien soit loué ou non. Elles réduisent le rendement net." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                </Grid>

                {/* Common Charges */}
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.chargesCopro')}
                    value={chargesCopro}
                    onChange={setChargesCopro}
                    suffix="€/mois"
                    step={10}
                    tooltip={t('simulateur.tooltips.coOwnershipFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.taxeFonciere')}
                    value={taxeFonciere}
                    onChange={setTaxeFonciere}
                    suffix="€/an"
                    step={50}
                    tooltip={t('simulateur.tooltips.propertyTaxLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.assurancePNO')}
                    value={assurancePNO}
                    onChange={setAssurancePNO}
                    suffix="€/an"
                    step={10}
                    tooltip={t('simulateur.tooltips.landlordInsuranceLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2">{t('simulateur.fields.gestionLocative')}: {gestionLocative}%</Typography>
                      <Tooltip title="Frais de gestion par une agence (recherche locataire, états des lieux, encaissement, relances). Généralement 6-10% des loyers. 0% si vous gérez seul." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                      </Tooltip>
                    </Box>
                    <Slider
                      value={gestionLocative}
                      onChange={(_, v) => setGestionLocative(v)}
                      min={0}
                      max={15}
                      step={0.5}
                      valueLabelDisplay="auto"
                      valueLabelFormat={(v) => `${v}%`}
                    />
                  </Box>
                </Grid>

                {/* Additional Charges */}
                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">{t('simulateur.sections.optionalCharges')}</Typography>
                    <Tooltip title="Charges facultatives selon votre situation. Utiles pour une simulation plus précise." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2">{t("simulateur.sliders.gliInsurance", { value: assuranceGLI })}</Typography>
                      <Tooltip title="Garantie Loyers Impayés : couvre les impayés et dégradations. Coût : 2-4% des loyers. Alternative : caution Visale (gratuite)." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                      </Tooltip>
                    </Box>
                    <Slider
                      value={assuranceGLI}
                      onChange={(_, v) => setAssuranceGLI(v)}
                      min={0}
                      max={5}
                      step={0.1}
                      valueLabelDisplay="auto"
                      valueLabelFormat={(v) => `${v}%`}
                    />
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.maintenanceProvision')}
                    value={provisionTravaux}
                    onChange={setProvisionTravaux}
                    suffix="€/an"
                    step={100}
                    tooltip={t('simulateur.tooltips.maintenanceProvisionLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.accountant')}
                    value={comptable}
                    onChange={setComptable}
                    suffix="€/an"
                    step={50}
                    tooltip={t('simulateur.tooltips.accountantLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.cfe')}
                    value={CFE}
                    onChange={setCFE}
                    suffix="€/an"
                    step={50}
                    tooltip={t('simulateur.tooltips.cfeLong')}
                  />
                </Grid>

                {/* Section comparative des modes de location */}
                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      📊 Comparatif des modes de location
                    </Typography>
                    <Tooltip title="Chaque mode a ses avantages et inconvénients. Le choix dépend de votre temps disponible, votre tolérance au risque, et vos objectifs de rendement." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                  <Grid container spacing={2}>
                    {/* Location Nue */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper 
                        elevation={rentalMode === 'classique' ? 3 : 0} 
                        sx={{ 
                          p: 2, 
                          borderRadius: 2, 
                          border: '1px solid', 
                          borderColor: rentalMode === 'classique' ? 'primary.main' : 'divider',
                          bgcolor: rentalMode === 'classique' ? 'primary.50' : 'background.paper',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' }
                        }}
                        onClick={() => setRentalMode('classique')}
                      >
                        <Typography variant="subtitle2" fontWeight={600} color="primary.main" gutterBottom>
                          {t("simulateur.rentalModes.nue.title")}
                        </Typography>
                        <Typography variant="caption" color="success.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.prosTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0, mb: 1 }}>
                          <li>{t("simulateur.rentalModes.nue.pros.0")}</li>
                          <li>{t("simulateur.rentalModes.nue.pros.1")}</li>
                          <li>{t("simulateur.rentalModes.nue.pros.2")}</li>
                          <li>{t("simulateur.rentalModes.nue.pros.3")}</li>
                        </Typography>
                        <Typography variant="caption" color="error.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.consTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0 }}>
                          <li>{t("simulateur.rentalModes.nue.cons.0")}</li>
                          <li>{t("simulateur.rentalModes.nue.cons.1")}</li>
                          <li>{t("simulateur.rentalModes.nue.cons.2")}</li>
                        </Typography>
                      </Paper>
                    </Grid>

                    {/* Meublée Longue Durée */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper 
                        elevation={rentalMode === 'meublee' ? 3 : 0} 
                        sx={{ 
                          p: 2, 
                          borderRadius: 2, 
                          border: '1px solid', 
                          borderColor: rentalMode === 'meublee' ? 'primary.main' : 'divider',
                          bgcolor: rentalMode === 'meublee' ? 'primary.50' : 'background.paper',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' }
                        }}
                        onClick={() => setRentalMode('meublee')}
                      >
                        <Typography variant="subtitle2" fontWeight={600} color="primary.main" gutterBottom>
                          {t("simulateur.rentalModes.meublee.title")}
                        </Typography>
                        <Typography variant="caption" color="success.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.prosTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0, mb: 1 }}>
                          <li>{t("simulateur.rentalModes.meublee.pros.0")}</li>
                          <li>{t("simulateur.rentalModes.meublee.pros.1")}</li>
                          <li>{t("simulateur.rentalModes.meublee.pros.2")}</li>
                          <li>{t("simulateur.rentalModes.meublee.pros.3")}</li>
                        </Typography>
                        <Typography variant="caption" color="error.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.consTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0 }}>
                          <li>{t("simulateur.rentalModes.meublee.cons.0")}</li>
                          <li>{t("simulateur.rentalModes.meublee.cons.1")}</li>
                          <li>{t("simulateur.rentalModes.meublee.cons.2")}</li>
                        </Typography>
                      </Paper>
                    </Grid>

                    {/* Co-location */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper 
                        elevation={rentalMode === 'colocation' ? 3 : 0} 
                        sx={{ 
                          p: 2, 
                          borderRadius: 2, 
                          border: '1px solid', 
                          borderColor: rentalMode === 'colocation' ? 'primary.main' : 'divider',
                          bgcolor: rentalMode === 'colocation' ? 'primary.50' : 'background.paper',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' }
                        }}
                        onClick={() => setRentalMode('colocation')}
                      >
                        <Typography variant="subtitle2" fontWeight={600} color="primary.main" gutterBottom>
                          {t("simulateur.rentalModes.colocation.title")}
                        </Typography>
                        <Typography variant="caption" color="success.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.prosTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0, mb: 1 }}>
                          <li>{t("simulateur.rentalModes.colocation.pros.0")}</li>
                          <li>{t("simulateur.rentalModes.colocation.pros.1")}</li>
                          <li>{t("simulateur.rentalModes.colocation.pros.2")}</li>
                          <li>{t("simulateur.rentalModes.colocation.pros.3")}</li>
                        </Typography>
                        <Typography variant="caption" color="error.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.consTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0 }}>
                          <li>{t("simulateur.rentalModes.colocation.cons.0")}</li>
                          <li>{t("simulateur.rentalModes.colocation.cons.1")}</li>
                          <li>{t("simulateur.rentalModes.colocation.cons.2")}</li>
                          <li>{t("simulateur.rentalModes.colocation.cons.3")}</li>
                        </Typography>
                      </Paper>
                    </Grid>

                    {/* Saisonnière */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper 
                        elevation={rentalMode === 'saisonniere' ? 3 : 0} 
                        sx={{ 
                          p: 2, 
                          borderRadius: 2, 
                          border: '1px solid', 
                          borderColor: rentalMode === 'saisonniere' ? 'primary.main' : 'divider',
                          bgcolor: rentalMode === 'saisonniere' ? 'primary.50' : 'background.paper',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' }
                        }}
                        onClick={() => setRentalMode('saisonniere')}
                      >
                        <Typography variant="subtitle2" fontWeight={600} color="primary.main" gutterBottom>
                          {t("simulateur.rentalModes.saisonniere.title")}
                        </Typography>
                        <Typography variant="caption" color="success.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.prosTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0, mb: 1 }}>
                          <li>{t("simulateur.rentalModes.saisonniere.pros.0")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.pros.1")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.pros.2")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.pros.3")}</li>
                        </Typography>
                        <Typography variant="caption" color="error.main" display="block" sx={{ mb: 1 }}>
                          <strong>{t("simulateur.rentalModes.nue.consTitle")}</strong>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="ul" sx={{ pl: 2, m: 0 }}>
                          <li>{t("simulateur.rentalModes.saisonniere.cons.0")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.cons.1")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.cons.2")}</li>
                          <li>{t("simulateur.rentalModes.saisonniere.cons.3")}</li>
                        </Typography>
                      </Paper>
                    </Grid>
                  </Grid>
                </Grid>
              </Grid>
            </InputSection>
              )}

              {/* Tab 2: Financement */}
              {activeTab === 2 && (
            <InputSection
              title={t('simulateur.sections.financement')}
              icon={<AccountBalance color="info" />}
            >
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.apportPersonnel')}
                    value={apportPersonnel}
                    onChange={setApportPersonnel}
                    suffix="€"
                    step={1000}
                    tooltip={t('simulateur.tooltips.downPaymentLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2" color="text.secondary">{t('simulateur.fields.montantEmprunt')}</Typography>
                      <Tooltip title="Calcul : Investissement total - Apport - Subventions - Éco-PTZ. C'est la somme que la banque vous prête." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                      </Tooltip>
                    </Box>
                    <TextField
                      fullWidth
                      value={formatCurrency(calculations.montantEmprunt)}
                      InputProps={{ readOnly: true }}
                      variant="outlined"
                      size="small"
                      sx={{ '& .MuiInputBase-input': { fontWeight: 600 } }}
                    />
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.tauxInteret')}
                    value={tauxInteret}
                    onChange={setTauxInteret}
                    suffix="%"
                    step={0.1}
                    max={10}
                    tooltip={t('simulateur.tooltips.interestRateLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.fields.dureeEmprunt')}
                    value={dureeEmprunt}
                    onChange={setDureeEmprunt}
                    suffix={t('simulateur.units.years')}
                    step={1}
                    min={1}
                    max={30}
                    tooltip={t('simulateur.tooltips.loanDurationLong')}
                  />
                </Grid>

                {/* Loan-related costs */}
                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">{t('simulateur.sections.financingFees')}</Typography>
                    <Tooltip title="Frais liés à l'obtention du prêt. Ils sont ajoutés à l'investissement total." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.applicationFees')}
                    value={fraisDossier}
                    onChange={setFraisDossier}
                    suffix="€"
                    step={100}
                    tooltip={t('simulateur.tooltips.applicationFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.guaranteeFees')}
                    value={fraisGarantie}
                    onChange={setFraisGarantie}
                    suffix="%"
                    step={0.1}
                    max={3}
                    tooltip={t('simulateur.tooltips.guaranteeFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.brokerFees')}
                    value={fraisCourtage}
                    onChange={setFraisCourtage}
                    suffix="€"
                    step={100}
                    tooltip={t('simulateur.tooltips.brokerFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.borrowerInsurance')}
                    value={assuranceEmprunteur}
                    onChange={setAssuranceEmprunteur}
                    suffix="%/an"
                    step={0.05}
                    max={1}
                    tooltip={t('simulateur.tooltips.borrowerInsuranceLong')}
                  />
                </Grid>
              </Grid>
            </InputSection>
              )}

              {/* Tab 3: Co-investissement */}
              {activeTab === 3 && (
            <InputSection
              title={t('simulateur.sections.coInvestment')}
              icon={<GroupIcon color="secondary" />}
            >
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={multiInvestor}
                        onChange={(e) => setMultiInvestor(e.target.checked)}
                        color="secondary"
                      />
                    }
                    label={t('simulateur.labels.multiInvestor')}
                  />
                </Grid>

                {multiInvestor && (
                  <>
                    <Grid item xs={12}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Répartition entre investisseurs (total: {investors.reduce((sum, inv) => sum + inv.percent, 0)}%)
                      </Typography>
                      {investors.reduce((sum, inv) => sum + inv.percent, 0) !== 100 && (
                        <Chip 
                          label="⚠️ Le total doit faire 100%" 
                          color="warning" 
                          size="small" 
                          sx={{ mb: 2 }}
                        />
                      )}
                    </Grid>

                    {investors.map((investor, index) => (
                      <Grid item xs={12} key={index}>
                        <Paper
                          elevation={0}
                          sx={(theme) => ({
                            p: 2,
                            borderRadius: 2,
                            backgroundColor: alpha(theme.palette.secondary.main, 0.03),
                            border: `1px solid ${alpha(theme.palette.secondary.main, 0.1)}`,
                          })}
                        >
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
                            <TextField
                              label={t('simulateur.labels.investorName')}
                              value={investor.name}
                              onChange={(e) => updateInvestor(index, 'name', e.target.value)}
                              size="small"
                              sx={{ flex: 1 }}
                            />
                            <TextField
                              label={t('simulateur.labels.investorShare')}
                              type="number"
                              value={investor.percent}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === '') {
                                  updateInvestor(index, 'percent', 0);
                                  return;
                                }
                                let cleaned = raw;
                                if (/^0[0-9]/.test(cleaned)) cleaned = cleaned.replace(/^0+/, '') || '0';
                                const num = parseFloat(cleaned);
                                if (!isNaN(num)) updateInvestor(index, 'percent', Math.max(0, Math.min(100, num)));
                              }}
                              InputProps={{
                                endAdornment: <InputAdornment position="end">%</InputAdornment>,
                              }}
                              inputProps={{ min: 0, max: 100, step: 1 }}
                              size="small"
                              sx={{ width: 100 }}
                            />
                            {investors.length > 2 && (
                              <IconButton 
                                size="small" 
                                onClick={() => removeInvestor(index)}
                                color="error"
                              >
                                <CloseIcon fontSize="small" />
                              </IconButton>
                            )}
                          </Box>
                          
                          <FormControlLabel
                            control={
                              <Switch
                                checked={investor.usesCredit !== false}
                                onChange={(e) => {
                                  const usesCredit = e.target.checked;
                                  updateInvestor(index, 'usesCredit', usesCredit);
                                  if (!usesCredit) {
                                    const partInvestissement = (calculations.investissementTotal || 0) * (investor.percent / 100);
                                    updateInvestor(index, 'apport', Math.round(partInvestissement));
                                  }
                                }}
                                size="small"
                              />
                            }
                            label={t('simulateur.labels.usesCredit')}
                          />
                          
                          {investor.usesCredit !== false ? (
                            <Grid container spacing={1} sx={{ mt: 1 }}>
                              <Grid item xs={6} sm={3}>
                                <TextField
                                  label={t('simulateur.labels.contribution')}
                                  type="number"
                                  value={investor.apport}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      updateInvestor(index, 'apport', 0);
                                      return;
                                    }
                                    const num = parseFloat(raw);
                                    if (!isNaN(num)) updateInvestor(index, 'apport', num);
                                  }}
                                  InputProps={{ endAdornment: <InputAdornment position="end">€</InputAdornment> }}
                                  size="small"
                                  fullWidth
                                  helperText={t('simulateur.messages.cash')}
                                />
                              </Grid>
                              <Grid item xs={6} sm={3}>
                                <TextField
                                  label={t('simulateur.labels.credit')}
                                  type="number"
                                  value={investor.creditAmount}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      updateInvestor(index, 'creditAmount', 0);
                                      return;
                                    }
                                    const num = parseFloat(raw);
                                    if (!isNaN(num)) updateInvestor(index, 'creditAmount', num);
                                  }}
                                  InputProps={{ endAdornment: <InputAdornment position="end">€</InputAdornment> }}
                                  size="small"
                                  fullWidth
                                  helperText={t('simulateur.messages.borrowed')}
                                />
                              </Grid>
                              <Grid item xs={6} sm={3}>
                                <TextField
                                  label={t("simulateur.ui.rate")}
                                  type="number"
                                  value={investor.creditRate}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      updateInvestor(index, 'creditRate', 0);
                                      return;
                                    }
                                    const num = parseFloat(raw);
                                    if (!isNaN(num)) updateInvestor(index, 'creditRate', num);
                                  }}
                                  InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                                  inputProps={{ step: 0.1 }}
                                  size="small"
                                  fullWidth
                                />
                              </Grid>
                              <Grid item xs={6} sm={3}>
                                <TextField
                                  label={t('simulateur.labels.loanDuration')}
                                  type="number"
                                  value={investor.creditDuration}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      updateInvestor(index, 'creditDuration', 0);
                                      return;
                                    }
                                    const num = parseFloat(raw);
                                    if (!isNaN(num)) updateInvestor(index, 'creditDuration', num);
                                  }}
                                  InputProps={{ endAdornment: <InputAdornment position="end">{t("simulateur.ui.years")}</InputAdornment> }}
                                  size="small"
                                  fullWidth
                                />
                              </Grid>
                              {(investor.creditAmount || 0) > 0 && (
                                <Grid item xs={12}>
                                  <Box sx={{ p: 1, bgcolor: 'primary.50', borderRadius: 1 }}>
                                    <Typography variant="body2" fontWeight={600} color="primary.main">
                                      💳 Mensualité: {formatCurrency(calculateMonthlyPayment(investor.creditAmount || 0, investor.creditRate || 3.5, investor.creditDuration || 20))}/mois
                                    </Typography>
                                  </Box>
                                </Grid>
                              )}
                            </Grid>
                          ) : (
                            <Box sx={{ mt: 1 }}>
                              <TextField
                                label={t("simulateur.ui.totalCashPurchase")}
                                type="number"
                                value={investor.apport}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    updateInvestor(index, 'apport', 0);
                                    return;
                                  }
                                  const num = parseFloat(raw);
                                  if (!isNaN(num)) updateInvestor(index, 'apport', num);
                                }}
                                InputProps={{ endAdornment: <InputAdornment position="end">€</InputAdornment> }}
                                size="small"
                                helperText={t('simulateur.messages.fullCashPurchase')}
                              />
                            </Box>
                          )}
                        </Paper>
                      </Grid>
                    ))}

                    {investors.length < 5 && (
                      <Grid item xs={12}>
                        <Button
                          startIcon={<AddIcon />}
                          onClick={addInvestor}
                          size="small"
                          variant="outlined"
                        >
                          Ajouter un investisseur
                        </Button>
                      </Grid>
                    )}
                  </>
                )}
              </Grid>
            </InputSection>
              )}

              {/* Tab 4: Fiscalité */}
              {activeTab === 4 && (
            <InputSection
              title={t('simulateur.sections.fiscalite')}
              icon={<Calculate color="warning" />}
            >
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <FormControl component="fieldset">
                    <Typography variant="body2" fontWeight={500} gutterBottom>
                      {t('simulateur.fields.locationType')}
                    </Typography>
                    <RadioGroup
                      row
                      value={locationType}
                      onChange={handleLocationTypeChange}
                    >
                      <FormControlLabel
                        value="LOCATION_NUE"
                        control={<Radio />}
                        label={t('simulateur.regimes.locationNue')}
                      />
                      <FormControlLabel
                        value="LMNP"
                        control={<Radio />}
                        label={t('simulateur.regimes.lmnp')}
                      />
                    </RadioGroup>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth size="small">
                    <Typography variant="body2" fontWeight={500} gutterBottom>
                      {t('simulateur.fields.taxRegime')}
                    </Typography>
                    <Select
                      value={taxRegime}
                      onChange={(e) => setTaxRegime(e.target.value)}
                    >
                      {locationType === 'LOCATION_NUE' ? [
                        <MenuItem key="micro" value="MICRO_FONCIER">
                          {t('simulateur.regimes.microFoncier')} (30% {t('simulateur.regimes.abatement')})
                        </MenuItem>,
                        <MenuItem key="reel" value="REEL">
                          {t('simulateur.regimes.reelFoncier')}
                        </MenuItem>
                      ] : [
                        <MenuItem key="micro" value="MICRO_BIC">
                          {t('simulateur.regimes.microBic')} (50% {t('simulateur.regimes.abatement')})
                        </MenuItem>,
                        <MenuItem key="reel" value="REEL">
                          {t('simulateur.regimes.reelBic')}
                        </MenuItem>
                      ]}
                    </Select>
                  </FormControl>
                </Grid>

                {/* Amortissements - uniquement en LMNP réel */}
                {locationType === 'LMNP' && taxRegime === 'REEL' && (
                  <>
                    <Grid item xs={12}>
                      <Divider sx={{ my: 1 }} />
                      <Typography variant="subtitle2" fontWeight={600} sx={{ mt: 2, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                        📊 Amortissements (LMNP Réel)
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                        L'amortissement permet de déduire la valeur du bien (hors terrain) de vos revenus imposables.
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Valeur du terrain"
                        type="number"
                        value={landValue}
                        onChange={(e) => setLandValue(parseFloat(e.target.value) || 0)}
                        InputProps={{
                          endAdornment: <InputAdornment position="end">€</InputAdornment>,
                        }}
                        size="small"
                        fullWidth
                        helperText={`Par défaut: ~15% du prix (${formatCurrency(prixAchat * 0.15)})`}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Valeur du bâtiment"
                        type="number"
                        value={buildingValue}
                        onChange={(e) => setBuildingValue(parseFloat(e.target.value) || 0)}
                        InputProps={{
                          endAdornment: <InputAdornment position="end">€</InputAdornment>,
                        }}
                        size="small"
                        fullWidth
                        helperText={`Par défaut: 85% × (prix - terrain) = ${formatCurrency((prixAchat - landValue) * 0.85)}`}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Durée amortissement bâtiment"
                        type="number"
                        value={buildingDepreciationYears}
                        onChange={(e) => setBuildingDepreciationYears(parseInt(e.target.value) || 15)}
                        InputProps={{
                          endAdornment: <InputAdornment position="end">ans</InputAdornment>,
                        }}
                        inputProps={{ min: 5, max: 50 }}
                        size="small"
                        fullWidth
                        helperText="Généralement 15-30 ans"
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <Paper elevation={0} sx={{ p: 2, bgcolor: 'info.50', borderRadius: 2 }}>
                        <Typography variant="body2" fontWeight={500} color="info.main">
                          💡 Amortissement annuel estimé: {formatCurrency(calculations.amortissementBatiment || 0)}/an
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Bâtiment sur {buildingDepreciationYears} ans + Mobilier {formatCurrency(furnitureValue)} sur {furnitureDepreciationYears} ans
                        </Typography>
                      </Paper>
                    </Grid>
                  </>
                )}
              </Grid>
            </InputSection>
              )}

              {/* Tab 5: Revente */}
              {activeTab === 5 && (
            <InputSection
              title={t('simulateur.sections.resale')}
              icon={<TrendingUp color="success" />}
            >
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t("simulateur.results.resalePrice")}
                    value={prixRevente}
                    onChange={setPrixRevente}
                    suffix="€"
                    step={5000}
                    tooltip={t('simulateur.tooltips.resalePriceLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.resaleYear')}
                    value={anneeRevente}
                    onChange={setAnneeRevente}
                    suffix="ans"
                    step={1}
                    min={1}
                    max={30}
                    tooltip={t('simulateur.tooltips.resaleYearLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <NumericInput
                    label={t('simulateur.labels.resaleFees')}
                    value={fraisReventePercent}
                    onChange={setFraisReventePercent}
                    suffix="%"
                    step={0.5}
                    max={10}
                    tooltip={t('simulateur.tooltips.resaleFeesLong')}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2" color="text.secondary">${t('simulateur.pdf.grossCapitalGain')}</Typography>
                      <Tooltip title="Calcul : Prix de revente - Prix d'achat - Travaux. C'est le gain théorique avant frais de revente et impôts." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                      </Tooltip>
                    </Box>
                    <TextField
                      fullWidth
                      value={formatCurrency(calculations.plusValueBrute)}
                      InputProps={{ readOnly: true }}
                      variant="outlined"
                      size="small"
                      sx={{ '& .MuiInputBase-input': { fontWeight: 600, color: calculations.plusValueBrute >= 0 ? 'success.main' : 'error.main' } }}
                    />
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                    <Typography variant="subtitle2" color="text.secondary">Bilan à {anneeRevente} ans</Typography>
                    <Tooltip title="Résumé de la rentabilité totale de l'opération sur la durée de détention choisie. Inclut les revenus locatifs cumulés et la plus-value à la revente." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                </Grid>
                <Grid item xs={6}>
                  <CompactResultCard
                    label={t("simulateur.results.cumulativeCashflow")}
                    value={formatCurrency(calculations.cashFlowCumuleRevente)}
                    tooltip={`Cash-flow mensuel × ${anneeRevente * 12} mois\n${formatCurrency(calculations.cashFlowMensuel)} × ${anneeRevente * 12} = ${formatCurrency(calculations.cashFlowCumuleRevente)}`}
                    color={calculations.cashFlowCumuleRevente >= 0 ? 'success' : 'error'}
                  />
                </Grid>
                <Grid item xs={6}>
                  <CompactResultCard
                    label={t("simulateur.results.netCapitalGain")}
                    value={formatCurrency(calculations.plusValueNette)}
                    tooltip={`Prix revente: ${formatCurrency(prixRevente)}\n− Prix achat: ${formatCurrency(prixAchat)}\n− Frais revente (${fraisReventePercent}%): ${formatCurrency(prixRevente * fraisReventePercent / 100)}\n= ${formatCurrency(calculations.plusValueNette)}`}
                    color={calculations.plusValueNette >= 0 ? 'success' : 'error'}
                  />
                </Grid>
                <Grid item xs={12}>
                  <CompactResultCard
                    label={t("simulateur.results.totalGain")}
                    value={formatCurrency(calculations.gainTotalRevente)}
                    subtitle={`Cash-flow + plus-value sur ${anneeRevente} ans`}
                    tooltip={`{t('simulateur.charts.cumulativeCashflow')}: ${formatCurrency(calculations.cashFlowCumuleRevente)}\n+ Plus-value nette: ${formatCurrency(calculations.plusValueNette)}\n= Gain total: ${formatCurrency(calculations.gainTotalRevente)}`}
                    color={calculations.gainTotalRevente >= 0 ? 'success' : 'error'}
                  />
                </Grid>
              </Grid>
            </InputSection>
              )}

              {/* Tab 6: Stress Test */}
              {activeTab === 6 && (
                <InputSection
                  title={t('simulateur.sections.stressTest')}
                  icon={<TrendingUp color="error" />}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                    <Typography variant="body2" color="text.secondary">
                      Simulez l'impact de conditions défavorables sur votre investissement
                    </Typography>
                    <Tooltip title="Le stress test permet de vérifier la résilience de votre investissement face à des scénarios défavorables : hausse des taux, vacance prolongée, baisse des loyers. Un bon investissement reste rentable même dans ces conditions." arrow placement="top">
                      <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                    </Tooltip>
                  </Box>
                  
                  <Grid container spacing={3}>
                    {/* Scénario de base */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'success.50', border: '1px solid', borderColor: 'success.200' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="subtitle2" fontWeight={600} color="success.main" gutterBottom>
                            🟢 Scénario de base
                          </Typography>
                          <Tooltip title="Vos paramètres actuels sans modification. Sert de référence pour comparer avec les scénarios défavorables." arrow placement="top">
                            <Info sx={{ fontSize: 14, color: 'success.main', cursor: 'help', mb: 0.5 }} />
                          </Tooltip>
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.ui.cashflow')}</Typography>
                            <Typography variant="body2" fontWeight={600} color={calculations.stressTests?.base?.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                              {formatCurrency(calculations.stressTests?.base?.cashFlowMensuel || 0)}/mois
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">TRI</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatPercent(calculations.stressTests?.base?.tri || 0)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">VAN</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatCurrency(calculations.stressTests?.base?.van || 0)}</Typography>
                          </Box>
                        </Box>
                      </Paper>
                    </Grid>
                    
                    {/* Taux +1% */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'warning.50', border: '1px solid', borderColor: 'warning.200' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="subtitle2" fontWeight={600} color="warning.main" gutterBottom>
                            🟡 Taux +1%
                          </Typography>
                          <Tooltip title="Simule une hausse des taux d'intérêt de 1 point. Important si vous avez un taux variable ou si vous devez renégocier votre crédit." arrow placement="top">
                            <Info sx={{ fontSize: 14, color: 'warning.main', cursor: 'help', mb: 0.5 }} />
                          </Tooltip>
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          Taux d'intérêt passe de {tauxInteret}% à {tauxInteret + 1}%
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.ui.cashflow')}</Typography>
                            <Typography variant="body2" fontWeight={600} color={calculations.stressTests?.tauxPlus1?.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                              {formatCurrency(calculations.stressTests?.tauxPlus1?.cashFlowMensuel || 0)}/mois
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">TRI</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatPercent(calculations.stressTests?.tauxPlus1?.tri || 0)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">VAN</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatCurrency(calculations.stressTests?.tauxPlus1?.van || 0)}</Typography>
                          </Box>
                        </Box>
                      </Paper>
                    </Grid>
                    
                    {/* Vacance x2 */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'warning.50', border: '1px solid', borderColor: 'warning.200' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="subtitle2" fontWeight={600} color="warning.main" gutterBottom>
                            🟡 Vacance x2
                          </Typography>
                          <Tooltip title="Simule un doublement de la vacance locative (périodes sans locataire). Pertinent en cas de marché locatif tendu ou de travaux imprévus." arrow placement="top">
                            <Info sx={{ fontSize: 14, color: 'warning.main', cursor: 'help', mb: 0.5 }} />
                          </Tooltip>
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          Vacance locative passe de {vacanceLocative}% à {vacanceLocative * 2}%
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.ui.cashflow')}</Typography>
                            <Typography variant="body2" fontWeight={600} color={calculations.stressTests?.vacanceDouble?.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                              {formatCurrency(calculations.stressTests?.vacanceDouble?.cashFlowMensuel || 0)}/mois
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">TRI</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatPercent(calculations.stressTests?.vacanceDouble?.tri || 0)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">VAN</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatCurrency(calculations.stressTests?.vacanceDouble?.van || 0)}</Typography>
                          </Box>
                        </Box>
                      </Paper>
                    </Grid>
                    
                    {/* Loyer -15% */}
                    <Grid item xs={12} md={6} lg={3}>
                      <Paper elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: 'error.50', border: '1px solid', borderColor: 'error.200' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography variant="subtitle2" fontWeight={600} color="error.main" gutterBottom>
                            🔴 Loyer -15%
                          </Typography>
                          <Tooltip title="Simule une baisse des loyers de 15%. Peut arriver en cas de crise économique, de suroffre sur le marché, ou d'encadrement des loyers plus strict." arrow placement="top">
                            <Info sx={{ fontSize: 14, color: 'error.main', cursor: 'help', mb: 0.5 }} />
                          </Tooltip>
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          Loyer diminué de 15%
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">{t('simulateur.ui.cashflow')}</Typography>
                            <Typography variant="body2" fontWeight={600} color={calculations.stressTests?.loyerMoins15?.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                              {formatCurrency(calculations.stressTests?.loyerMoins15?.cashFlowMensuel || 0)}/mois
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">TRI</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatPercent(calculations.stressTests?.loyerMoins15?.tri || 0)}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary">VAN</Typography>
                            <Typography variant="body2" fontWeight={600}>{formatCurrency(calculations.stressTests?.loyerMoins15?.van || 0)}</Typography>
                          </Box>
                        </Box>
                      </Paper>
                    </Grid>
                  </Grid>
                  
                  {/* Graphique TRI par durée */}
                  <Box sx={{ mt: 4 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                        TRI selon la durée de détention
                      </Typography>
                      <Tooltip title="Ce graphique montre comment le TRI (Taux de Rendement Interne) évolue selon la durée de détention du bien (avec une valorisation de +2%/an). La durée optimale est celle qui maximise le TRI." arrow placement="top">
                        <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help', mb: 0.5 }} />
                      </Tooltip>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      Durée optimale: <strong>{calculations.dureeOptimale} ans</strong> (TRI max: {formatPercent(calculations.triMax || 0)})
                    </Typography>
                    <ResponsiveContainer width="100%" height={250}>
                      <AreaChart data={calculations.dureeOptimaleData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="annees" label={{ value: t('simulateur.charts.years'), position: 'bottom' }} />
                        <YAxis tickFormatter={(v) => `${v.toFixed(1)}%`} />
                        <RechartsTooltip formatter={(value) => formatPercent(value)} />
                        <Area type="monotone" dataKey="tri" name="TRI" stroke="#2196f3" fill="#2196f3" fillOpacity={0.3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </InputSection>
              )}

              {/* Tab 7: Visites & Docs */}
              {activeTab === 7 && (
                <InputSection
                  title={t('simulateur.sections.visitsDocs')}
                  icon={<ChecklistIcon color="primary" />}
                >
                  {/* Section Visites */}
                  <Box sx={{ mb: 4 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle1" fontWeight={600}>
                          🏠 Visites effectuées
                        </Typography>
                        <Tooltip title="Enregistrez chaque visite avec une date, une note sur 5, et une checklist des points à vérifier. Utile pour comparer plusieurs biens et ne rien oublier." arrow placement="top">
                          <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                        </Tooltip>
                      </Box>
                      <Button
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() => setVisits([...visits, {
                          id: Date.now(),
                          date: new Date().toISOString().split('T')[0],
                          notes: '',
                          rating: 3,
                          checklist: {
                            etatGeneral: false,
                            humidite: false,
                            isolation: false,
                            toiture: false,
                            electricite: false,
                            plomberie: false,
                            chauffage: false,
                            voisinage: false,
                            exposition: false,
                            parking: false,
                          }
                        }])}
                      >
                        Nouvelle visite
                      </Button>
                    </Box>
                    
                    {visits.length === 0 ? (
                      <Paper elevation={0} sx={{ p: 3, textAlign: 'center', bgcolor: 'grey.50', borderRadius: 2 }}>
                        <Typography color="text.secondary">
                          Aucune visite enregistrée. Cliquez sur "Nouvelle visite" pour commencer.
                        </Typography>
                      </Paper>
                    ) : (
                      <Grid container spacing={2}>
                        {visits.map((visit, index) => (
                          <Grid item xs={12} key={visit.id}>
                            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                  <TextField
                                    type="date"
                                    size="small"
                                    value={visit.date}
                                    onChange={(e) => {
                                      const newVisits = [...visits];
                                      newVisits[index].date = e.target.value;
                                      setVisits(newVisits);
                                    }}
                                    sx={{ width: 150 }}
                                  />
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    {[1,2,3,4,5].map(star => (
                                      <IconButton
                                        key={star}
                                        size="small"
                                        onClick={() => {
                                          const newVisits = [...visits];
                                          newVisits[index].rating = star;
                                          setVisits(newVisits);
                                        }}
                                        sx={{ p: 0.25 }}
                                      >
                                        <Typography sx={{ color: star <= visit.rating ? 'warning.main' : 'grey.300', fontSize: 20 }}>
                                          ★
                                        </Typography>
                                      </IconButton>
                                    ))}
                                  </Box>
                                </Box>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setVisits(visits.filter((_, i) => i !== index))}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Box>
                              
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                Checklist :
                              </Typography>
                              <Grid container spacing={1} sx={{ mb: 2 }}>
                                {Object.entries(visit.checklist).map(([key, checked]) => (
                                  <Grid item xs={6} sm={4} md={3} key={key}>
                                    <FormControlLabel
                                      control={
                                        <Switch
                                          size="small"
                                          checked={checked}
                                          onChange={(e) => {
                                            const newVisits = [...visits];
                                            newVisits[index].checklist[key] = e.target.checked;
                                            setVisits(newVisits);
                                          }}
                                        />
                                      }
                                      label={<Typography variant="caption">{{
                                        etatGeneral: 'État général',
                                        humidite: 'Humidité',
                                        isolation: 'Isolation',
                                        toiture: 'Toiture',
                                        electricite: 'Électricité',
                                        plomberie: 'Plomberie',
                                        chauffage: 'Chauffage',
                                        voisinage: 'Voisinage',
                                        exposition: 'Exposition',
                                        parking: 'Parking',
                                      }[key]}</Typography>}
                                      sx={{ m: 0 }}
                                    />
                                  </Grid>
                                ))}
                              </Grid>
                              
                              <TextField
                                fullWidth
                                multiline
                                rows={2}
                                size="small"
                                placeholder="Notes de visite..."
                                value={visit.notes}
                                onChange={(e) => {
                                  const newVisits = [...visits];
                                  newVisits[index].notes = e.target.value;
                                  setVisits(newVisits);
                                }}
                              />
                            </Paper>
                          </Grid>
                        ))}
                      </Grid>
                    )}
                  </Box>
                  
                  <Divider sx={{ my: 3 }} />
                  
                  {/* Section Documents */}
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle1" fontWeight={600}>
                          📄 Documents & Liens
                        </Typography>
                        <Tooltip title="Stockez les liens vers vos documents importants : annonces, diagnostics (DPE, amiante...), compromis de vente, offres de prêt. Tout est sauvegardé avec le projet." arrow placement="top">
                          <Info sx={{ fontSize: 16, color: 'text.disabled', cursor: 'help' }} />
                        </Tooltip>
                      </Box>
                      <Button
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() => setDocuments([...documents, {
                          id: Date.now(),
                          name: '',
                          url: '',
                          type: 'autre',
                          notes: '',
                        }])}
                      >
                        Ajouter document
                      </Button>
                    </Box>
                    
                    {documents.length === 0 ? (
                      <Paper elevation={0} sx={{ p: 3, textAlign: 'center', bgcolor: 'grey.50', borderRadius: 2 }}>
                        <Typography color="text.secondary">
                          Aucun document. Ajoutez des liens vers vos documents (annonce, diagnostics, compromis...).
                        </Typography>
                      </Paper>
                    ) : (
                      <Grid container spacing={2}>
                        {documents.map((doc, index) => (
                          <Grid item xs={12} sm={6} key={doc.id}>
                            <Paper elevation={0} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                <Select
                                  size="small"
                                  value={doc.type}
                                  onChange={(e) => {
                                    const newDocs = [...documents];
                                    newDocs[index].type = e.target.value;
                                    setDocuments(newDocs);
                                  }}
                                  sx={{ minWidth: 120 }}
                                >
                                  <MenuItem value="annonce">{t('simulateur.visitDocs.announcement')}</MenuItem>
                                  <MenuItem value="diagnostics">{t('simulateur.visitDocs.diagnostics')}</MenuItem>
                                  <MenuItem value="compromis">{t('simulateur.visitDocs.compromise')}</MenuItem>
                                  <MenuItem value="financement\">{t('simulateur.ui.financing')}</MenuItem>
                                  <MenuItem value="photo">{t('simulateur.visitDocs.photos')}</MenuItem>
                                  <MenuItem value="autre">{t('simulateur.visitDocs.other')}</MenuItem>
                                </Select>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setDocuments(documents.filter((_, i) => i !== index))}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Box>
                              <TextField
                                fullWidth
                                size="small"
                                placeholder="Nom du document"
                                value={doc.name}
                                onChange={(e) => {
                                  const newDocs = [...documents];
                                  newDocs[index].name = e.target.value;
                                  setDocuments(newDocs);
                                }}
                                sx={{ mb: 1 }}
                              />
                              <TextField
                                fullWidth
                                size="small"
                                placeholder="URL ou chemin..."
                                value={doc.url}
                                onChange={(e) => {
                                  const newDocs = [...documents];
                                  newDocs[index].url = e.target.value;
                                  setDocuments(newDocs);
                                }}
                                InputProps={{
                                  endAdornment: doc.url && (
                                    <InputAdornment position="end">
                                      <IconButton size="small" onClick={() => window.open(doc.url, '_blank')}>
                                        <ViewIcon fontSize="small" />
                                      </IconButton>
                                    </InputAdornment>
                                  )
                                }}
                              />
                            </Paper>
                          </Grid>
                        ))}
                      </Grid>
                    )}
                  </Box>
                </InputSection>
              )}
            </Grid>

          {/* Results - Always on top, full width */}
          <Grid item xs={12} sx={{ order: 1 }}>
            <Card
              sx={(theme) => ({
                position: 'sticky',
                top: 80,
                borderRadius: 3,
                zIndex: 10,
                background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.03)} 0%, ${alpha(theme.palette.secondary.main, 0.03)} 100%)`,
              })}
            >
              <CardContent sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                  <TrendingUp color="primary" sx={{ fontSize: 20 }} />
                  <Typography variant="subtitle1" fontWeight={600}>
                    {t('simulateur.results.title')}
                  </Typography>
                </Box>

                <Grid container spacing={1.5}>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.rendementBrut')}
                      value={formatPercent(calculations.rendementBrut)}
                      tooltip={`Loyer brut ÷ Investissement total\n${formatCurrency(calculations.loyerAnnuelBrut)} ÷ ${formatCurrency(calculations.investissementTotal)} = ${formatPercent(calculations.rendementBrut)}`}
                      color="info"
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.rendementNet')}
                      value={formatPercent(calculations.rendementNet)}
                      tooltip={`(Loyer net − Charges) ÷ Investissement\n(${formatCurrency(calculations.loyerAnnuelNet)} − ${formatCurrency(calculations.totalCharges)}) ÷ ${formatCurrency(calculations.investissementTotal)} = ${formatPercent(calculations.rendementNet)}`}
                      color="primary"
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.rendementNetNet')}
                      value={formatPercent(calculations.rendementNetNet)}
                      tooltip={`(Loyer net − Charges − Impôt) ÷ Investissement\n(${formatCurrency(calculations.loyerAnnuelNet)} − ${formatCurrency(calculations.totalCharges)} − ${formatCurrency(calculations.impotEstime)}) ÷ ${formatCurrency(calculations.investissementTotal)} = ${formatPercent(calculations.rendementNetNet)}`}
                      color={calculations.rendementNetNet >= 0 ? 'success' : 'error'}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.cashFlowMensuel')}
                      value={formatCurrency(calculations.cashFlowMensuel)}
                      tooltip={`Loyer net/12 − Charges/12 − Mensualité − Impôt/12\n${formatCurrency(calculations.loyerAnnuelNet/12)} − ${formatCurrency(calculations.totalCharges/12)} − ${formatCurrency(calculations.mensualiteTotale)} − ${formatCurrency(calculations.impotEstime/12)} = ${formatCurrency(calculations.cashFlowMensuel)}`}
                      color={calculations.cashFlowMensuel >= 0 ? 'success' : 'error'}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.mensualiteCredit')}
                      value={formatCurrency(calculations.mensualiteCredit)}
                      tooltip={`Capital ${formatCurrency(calculations.montantEmprunt)} à ${tauxInteret}% sur ${dureeEmprunt} ans\n+ Assurance ${formatCurrency(calculations.assuranceEmprunteurAnnuelle/12)}/mois\nTotal: ${formatCurrency(calculations.mensualiteTotale)}/mois`}
                      color="warning"
                    />
                  </Grid>
                  {calculations.effortEpargne > 0 && (
                    <Grid item xs={6} sm={4} md={3}>
                      <CompactResultCard
                        label={t('simulateur.results.effortEpargne')}
                        value={formatCurrency(calculations.effortEpargne)}
                        tooltip={`Cash-flow négatif = épargne nécessaire\nVous devez compléter de ${formatCurrency(calculations.effortEpargne)}/mois`}
                        color="error"
                      />
                    </Grid>
                  )}
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.investissementTotal')}
                      value={formatCurrency(calculations.investissementTotal)}
                      tooltip={`Prix: ${formatCurrency(prixAchat)}\n+ Frais notaire: ${formatCurrency(calculations.fraisNotaireAmount)}\n+ Travaux: ${formatCurrency(travaux)}\n+ Frais agence: ${formatCurrency(fraisAgence)}\n+ Frais bancaires: ${formatCurrency(fraisDossier + calculations.fraisGarantieAmount + fraisCourtage)}`}
                      color="secondary"
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.loyerAnnuel')}
                      value={formatCurrency(calculations.loyerAnnuelNet)}
                      tooltip={rentalMode === 'classique' 
                        ? `Loyer brut: ${formatCurrency(calculations.loyerAnnuelBrut)}\n− Vacance ${vacanceLocative}%: ${formatCurrency(calculations.loyerAnnuelBrut * vacanceLocative / 100)}`
                        : `Loyer brut: ${formatCurrency(calculations.loyerAnnuelBrut)}\n− Frais saisonniers: ${formatCurrency(calculations.chargesSaisonnieres)}`}
                      color="success"
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.chargesAnnuelles')}
                      value={formatCurrency(calculations.totalCharges + calculations.chargesSaisonnieres)}
                      tooltip={`Copro: ${formatCurrency(calculations.chargesAnnuelles.copropriete)}\nTaxe foncière: ${formatCurrency(calculations.chargesAnnuelles.taxeFonciere)}\nAssurance PNO: ${formatCurrency(calculations.chargesAnnuelles.assurancePNO)}\nGestion: ${formatCurrency(calculations.chargesAnnuelles.gestion)}\nAssurance empr.: ${formatCurrency(calculations.chargesAnnuelles.assuranceEmprunteur)}`}
                      color="warning"
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t('simulateur.results.impotEstime')}
                      value={formatCurrency(calculations.impotEstime)}
                      tooltip={`Revenu imposable: ${formatCurrency(calculations.revenuImposable)}\n× (TMI ${tauxMarginalInput}% + PS 17.2%)\n= ${formatCurrency(calculations.impotEstime)}/an`}
                      color="error"
                    />
                  </Grid>
                  
                  {/* Amortissement et Déficit (régime réel LMNP) */}
                  {locationType === 'LMNP' && taxRegime === 'REEL' && depreciationEnabled && (
                    <>
                      <Grid item xs={6} sm={4} md={3}>
                        <CompactResultCard
                          label={t("simulateur.results.depreciation")}
                          value={formatCurrency(calculations.amortissementTotal || 0)}
                          tooltip={`Bâtiment: ${formatCurrency(calculations.amortissementBatiment || 0)} (${buildingDepreciationYears} ans)\nMobilier: ${formatCurrency(calculations.amortissementMobilier || 0)} (${furnitureDepreciationYears} ans)\nTravaux: ${formatCurrency(calculations.amortissementTravaux || 0)} (${renovationDepreciationYears} ans)\nTotal: ${formatCurrency(calculations.amortissementTotal || 0)}/an`}
                          color="info"
                        />
                      </Grid>
                      {calculations.deficitFiscal > 0 && (
                        <Grid item xs={6} sm={4} md={3}>
                          <CompactResultCard
                            label={t("simulateur.results.bicDeficit")}
                            value={formatCurrency(calculations.deficitFiscal)}
                            tooltip={`Charges déductibles > Revenus locatifs\nRevenus: ${formatCurrency(calculations.loyerAnnuelNet)}\n− Charges: ${formatCurrency(calculations.totalCharges)}\n− Intérêts: ${formatCurrency(calculations.interetsAnnee1 || 0)}\n− Amortissements: ${formatCurrency(calculations.amortissementTotal || 0)}\n= Déficit: ${formatCurrency(calculations.deficitFiscal)}`}
                            color="success"
                          />
                        </Grid>
                      )}
                    </>
                  )}
                  
                  {/* Indicateurs avancés: TRI, VAN, Durée optimale */}
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t("simulateur.results.tri")}
                      value={formatPercent(calculations.tri || 0)}
                      tooltip={`Taux de Rendement Interne sur ${anneeRevente} ans\nMesure la rentabilité réelle de l'investissement en tenant compte de tous les flux.\nUn TRI > taux du crédit = bon investissement\nTRI = ${formatPercent(calculations.tri || 0)}`}
                      color={calculations.tri >= tauxInteret ? 'success' : 'warning'}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t("simulateur.results.van")}
                      value={formatCurrency(calculations.van || 0)}
                      tooltip={`Valeur Actuelle Nette (taux 3%)\nSomme des flux futurs actualisés à 3%\nVAN > 0 = création de valeur\nVAN = ${formatCurrency(calculations.van || 0)}`}
                      color={calculations.van >= 0 ? 'success' : 'error'}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4} md={3}>
                    <CompactResultCard
                      label={t("simulateur.results.optimalDuration")}
                      value={`${calculations.dureeOptimale || anneeRevente} ans`}
                      tooltip={`Durée de détention qui maximise le TRI\nDurée optimale: ${calculations.dureeOptimale} ans\nTRI max: ${formatPercent(calculations.triMax || 0)}\n(calculé avec +2%/an de valorisation)`}
                      color="info"
                    />
                  </Grid>
                </Grid>

                {/* Multi-Investor Breakdown */}
                {multiInvestor && investors.reduce((sum, inv) => sum + inv.percent, 0) === 100 && (
                  <Box sx={{ mt: 4 }}>
                    <Divider sx={{ mb: 2 }} />
                    <Typography variant="h6" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                      <GroupIcon color="secondary" />
                      {t('simulateur.coinvestment.distributionByInvestor')}
                    </Typography>
                    <Grid container spacing={2}>
                      {calculations.investorBreakdown.map((inv, index) => (
                        <Grid item xs={12} key={index}>
                          <Paper
                            elevation={0}
                            sx={(theme) => ({
                              p: 2,
                              borderRadius: 2,
                              backgroundColor: alpha(theme.palette.secondary.main, 0.05),
                              border: `1px solid ${alpha(theme.palette.secondary.main, 0.2)}`,
                            })}
                          >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                              <Typography variant="subtitle1" fontWeight={600}>
                                {inv.name} ({inv.percent}%)
                              </Typography>
                              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.contribution')}</Typography>
                                  <Typography variant="body2" fontWeight={500}>{formatCurrency(inv.apport)}</Typography>
                                </Box>
                                  <Box sx={{ textAlign: 'right', cursor: 'help' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.investment')}</Typography>
                                  <Typography variant="body2" fontWeight={500}>{formatCurrency(inv.investissement)}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.rentPerYear')}</Typography>
                                  <Typography variant="body2" fontWeight={500} color="success.main">{formatCurrency(inv.loyerAnnuel)}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.chargesPerYear')}</Typography>
                                  <Typography variant="body2" fontWeight={500} color="warning.main">{formatCurrency(inv.chargesAnnuelles)}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.monthlyCF')}</Typography>
                                  <Typography variant="body2" fontWeight={600} color={inv.cashFlowMensuel >= 0 ? 'success.main' : 'error.main'}>
                                    {formatCurrency(inv.cashFlowMensuel)}
                                  </Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">{t('simulateur.coinvestment.annualCF')}</Typography>
                                  <Typography variant="body2" fontWeight={600} color={inv.cashFlowAnnuel >= 0 ? 'success.main' : 'error.main'}>
                                    {formatCurrency(inv.cashFlowAnnuel)}
                                  </Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  <Typography variant="caption" color="text.secondary">Impôts/an</Typography>
                                  <Typography variant="body2" fontWeight={500} color={inv.impotEstime <= 0 ? 'success.main' : 'error.main'}>
                                    {inv.impotEstime <= 0 ? '✅ 0 €' : formatCurrency(inv.impotEstime)}
                                  </Typography>
                                </Box>
                                <Tooltip title={
                                  `Loyer net: ${formatCurrency(inv.loyerAnnuel)}\n` +
                                  `- Charges: ${formatCurrency(inv.chargesAnnuelles)}\n` +
                                  `- Amortissement: ${formatCurrency((calculations.amortissementTotal || 0) * (inv.percent / 100))}\n` +
                                  `= Imposable: ${formatCurrency(Math.max(0, inv.loyerAnnuel - inv.chargesAnnuelles - (calculations.amortissementTotal || 0) * (inv.percent / 100)))}\n\n` +
                                  (inv.impotEstime <= 0 ? '✅ Pas d impôts (amorti > revenus)' : '⚠️ Impôts à payer')
                                } arrow placement="top">
                                  <Box sx={{ textAlign: 'right', cursor: 'help' }}>
                                  <Typography variant="caption" color="text.secondary">CF net d'impôts</Typography>
                                  <Typography variant="body2" fontWeight={600} color={(inv.cashFlowAnnuel - inv.impotEstime) >= 0 ? 'success.main' : 'error.main'}>
                                    {formatCurrency(inv.cashFlowAnnuel - inv.impotEstime)}
                                  </Typography>
                                </Box>
                                </Tooltip>
                              </Box>
                            </Box>
                          </Paper>
                        </Grid>
                      ))}
                    </Grid>
                  </Box>
                )}

                {/* Disclaimer */}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', mt: 3, fontStyle: 'italic' }}
                >
                  {t('simulateur.disclaimer')}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Charts Section */}
        <Box sx={{ mt: 4 }}>
          <Typography variant="h5" fontWeight={600} sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <TrendingUp color="primary" />
            {t('simulateur.charts.investmentEvolution')}
          </Typography>
          
          <Grid container spacing={3}>
            {/* Net Worth Evolution */}
            <Grid item xs={12} lg={6}>
              <Card sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={600} gutterBottom>
                    {t('simulateur.charts.netWealth')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {t('simulateur.charts.propertyValueSubtitle')}
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={calculations.evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="annee" label={{ value: t('simulateur.charts.years'), position: 'bottom' }} />
                      <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                      <RechartsTooltip formatter={(value) => formatCurrency(value)} />
                      <Legend />
                      <Area type="monotone" dataKey="valeurBien" name={t("simulateur.charts.propertyValue")} stroke="#2196f3" fill="#2196f3" fillOpacity={0.1} />
                      <Area type="monotone" dataKey="patrimoineNet" name="{t('simulateur.charts.netWealth')}" stroke="#4caf50" fill="#4caf50" fillOpacity={0.3} />
                      <Area type="monotone" dataKey="capitalRestant" name={t("simulateur.charts.remainingCapital")} stroke="#f44336" fill="#f44336" fillOpacity={0.1} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            {/* Cumulative Cash Flow */}
            <Grid item xs={12} lg={6}>
              <Card sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={600} gutterBottom>
                    {t('simulateur.charts.cumulativeCashflow')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {t('simulateur.charts.cashflowSubtitle')}
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={calculations.evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="annee" label={{ value: t('simulateur.charts.years'), position: 'bottom' }} />
                      <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                      <RechartsTooltip formatter={(value) => formatCurrency(value)} />
                      <Area 
                        type="monotone" 
                        dataKey="cashFlowCumule" 
                        name="{t('simulateur.charts.cumulativeCashflow')}" 
                        stroke="#9c27b0" 
                        fill="#9c27b0" 
                        fillOpacity={0.3} 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            {/* Loan Amortization */}
            <Grid item xs={12}>
              <Card sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Typography variant="h6" fontWeight={600} gutterBottom>
                    {t('simulateur.charts.loanAmortization')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {t('simulateur.charts.capitalInterestDistribution')}
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={calculations.evolutionData.filter(d => d.annee > 0)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="annee" label={{ value: t('simulateur.charts.years'), position: 'bottom' }} />
                      <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                      <RechartsTooltip formatter={(value) => formatCurrency(value)} />
                      <Legend />
                      <Bar dataKey="capitalAnnee" name={t("simulateur.charts.capitalRepaid")} stackId="a" fill="#4caf50" />
                      <Bar dataKey="interetsAnnee" name={t("simulateur.charts.interestPaid")} stackId="a" fill="#ff9800" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      </Box>
      )}
    </MainLayout>
  );
}
