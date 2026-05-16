import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Link,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Add as AddIcon,
  ArrowBack,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Email as EmailIcon,
  Home as HomeIcon,
  PhotoCamera,
  Star,
} from '@mui/icons-material';
import NegotiationLetterDialog from '../components/NegotiationLetterDialog';
import MainLayout from '../components/Layout/MainLayout';
import { useAuth } from '../contexts/AuthContext';
import { visitsApi } from '../utils/api';

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const formatPrice = (price) => {
  if (!price) return '-';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(price);
};

const RatingChip = ({ value, label, color }) => {
  if (value === null || value === undefined) return null;
  return (
    <Chip
      size="small"
      icon={<Star sx={{ fontSize: 14 }} />}
      label={`${label}: ${value}/10`}
      color={color}
      variant="outlined"
      sx={{ mr: 0.5, mb: 0.5 }}
    />
  );
};

export default function VisitProjectDetailPage() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [project, setProject] = useState(null);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [negoDialogOpen, setNegoDialogOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await visitsApi.listVisits(projectId);
      setProject(response.data.data?.project);
      setVisits(response.data.data?.visits || []);
      setError(null);
    } catch (err) {
      setError('Erreur lors du chargement');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (isAuthenticated && projectId) {
      loadData();
    }
  }, [isAuthenticated, projectId, loadData]);

  const handleDelete = async (id) => {
    try {
      await visitsApi.deleteVisit(id);
      setSnackbar({ open: true, message: 'Visite supprimée', severity: 'success' });
      setDeleteConfirm(null);
      loadData();
    } catch (err) {
      setSnackbar({ open: true, message: 'Erreur lors de la suppression', severity: 'error' });
    }
  };

  if (authLoading) return null;
  if (!isAuthenticated) {
    navigate('/login');
    return null;
  }

  return (
    <MainLayout>
      <Helmet>
        <title>{project?.name || 'Projet'} | Visites</title>
      </Helmet>

      <Box sx={{ p: 3 }}>
        {/* Breadcrumbs */}
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link
            underline="hover"
            color="inherit"
            sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}
            onClick={() => navigate('/visites/projets')}
          >
            <HomeIcon sx={{ mr: 0.5 }} fontSize="small" />
            Projets
          </Link>
          <Typography color="text.primary">{project?.name || '...'}</Typography>
        </Breadcrumbs>

        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <IconButton onClick={() => navigate('/visites/projets')}>
              <ArrowBack />
            </IconButton>
            <Box>
              <Typography variant="h4" component="h1">
                {project?.name || 'Chargement...'}
              </Typography>
              {project?.description && (
                <Typography variant="body2" color="text.secondary">
                  {project.description}
                </Typography>
              )}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<EmailIcon />}
              onClick={() => setNegoDialogOpen(true)}
              disabled={visits.length === 0}
            >
              Lettre de négociation
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate(`/visites/nouvelle?projectId=${projectId}`)}
            >
              Nouvelle visite
            </Button>
          </Box>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {loading ? (
          <Typography>Chargement...</Typography>
        ) : visits.length === 0 ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              <HomeIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                Aucune visite enregistrée
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                Ajoutez votre première visite immobilière
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => navigate(`/visites/nouvelle?projectId=${projectId}`)}
              >
                Nouvelle visite
              </Button>
            </CardContent>
          </Card>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Adresse</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Prix</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Notes</TableCell>
                  <TableCell>Photos</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visits.map((visit) => (
                  <TableRow
                    key={visit.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/visites/${visit.id}`)}
                  >
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {visit.address}
                      </Typography>
                      {visit.listingReference && (
                        <Typography variant="caption" color="text.secondary">
                          Réf: {visit.listingReference}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{formatDate(visit.visitDate)}</TableCell>
                    <TableCell>{formatPrice(visit.askingPrice)}</TableCell>
                    <TableCell>{visit.propertyType || '-'}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                        <RatingChip value={visit.ratingProfitability} label="Rentab." color="success" />
                        <RatingChip value={visit.ratingAppeal} label="Coup de ♥" color="secondary" />
                        <RatingChip value={visit.ratingWorkRisk} label="Travaux" color="warning" />
                      </Box>
                    </TableCell>
                    <TableCell>
                      {visit._count?.photos > 0 && (
                        <Chip
                          size="small"
                          icon={<PhotoCamera />}
                          label={visit._count.photos}
                          variant="outlined"
                        />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={(e) => { e.stopPropagation(); navigate(`/visites/${visit.id}/edit`); }}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={(e) => { e.stopPropagation(); setDeleteConfirm(visit); }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Supprimer cette visite ?</DialogTitle>
        <DialogContent>
          <Typography>
            Visite du {formatDate(deleteConfirm?.visitDate)} - {deleteConfirm?.address}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Annuler</Button>
          <Button onClick={() => handleDelete(deleteConfirm?.id)} color="error" variant="contained">
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Negotiation Letter Dialog */}
      <NegotiationLetterDialog
        open={negoDialogOpen}
        onClose={() => setNegoDialogOpen(false)}
        project={project}
        visits={visits}
      />
    </MainLayout>
  );
}
