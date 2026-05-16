import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Button, Chip, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, FormControl, InputLabel, Select,
  MenuItem, Grid, CircularProgress, InputAdornment,
} from '@mui/material';
import { Add, Edit, Delete, Visibility, CloudUpload, Search } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { adminApi, blogApi } from '../utils/api';

function hasMeaningfulContent(html = '') {
  if (typeof html !== 'string') return false;
  const hasMedia = /<(img|iframe|video|audio|embed|object)\b/i.test(html);
  const plainText = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return hasMedia || plainText.length > 0;
}

export default function AdminBlogPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const defaultPostLocale = isFr ? 'fr' : 'en';

  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editPost, setEditPost] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingTag, setCreatingTag] = useState(false);

  const [form, setForm] = useState({
    title: '',
    content: '',
    excerpt: '',
    featuredImage: '',
    status: 'DRAFT',
    categoryIds: [],
    tagIds: [],
    locale: defaultPostLocale,
    metaTitle: '',
    metaDescription: '',
  });

  const formatDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(isFr ? 'fr-FR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const statusLabels = isFr
    ? { DRAFT: 'Brouillon', PUBLISHED: 'Publié', ARCHIVED: 'Archivé' }
    : { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' };

  const asArray = (value) => (Array.isArray(value) ? value : []);

  const loadTaxonomyData = async ({ notifyOnError = false } = {}) => {
    const [categoriesResult, tagsResult] = await Promise.allSettled([
      blogApi.listCategories(),
      blogApi.listTags(),
    ]);

    let hasFailure = false;

    if (categoriesResult.status === 'fulfilled') {
      setCategories(asArray(categoriesResult.value?.data?.data));
    } else {
      hasFailure = true;
      setCategories([]);
      console.error('Failed to load blog categories:', categoriesResult.reason);
    }

    if (tagsResult.status === 'fulfilled') {
      setTags(asArray(tagsResult.value?.data?.data));
    } else {
      hasFailure = true;
      setTags([]);
      console.error('Failed to load blog tags:', tagsResult.reason);
    }

    if (notifyOnError && hasFailure) {
      enqueueSnackbar(isFr ? 'Impossible de charger les catégories/tags du blog.' : 'Failed to load blog categories/tags.', { variant: 'warning' });
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = { page: page + 1, limit: rowsPerPage };
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;

      const postsRes = await adminApi.listBlogPosts(params);
      const nextPosts = asArray(postsRes?.data?.data);

      setPosts(nextPosts);
      setTotal(Number(postsRes?.data?.pagination?.total) || nextPosts.length);
      loadTaxonomyData();
    } catch (err) {
      console.error('Failed to load blog data:', err);
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, rowsPerPage, statusFilter]);

  const resetForm = () => {
    setEditPost(null);
    setNewCategoryName('');
    setNewTagName('');
    setForm({
      title: '',
      content: '',
      excerpt: '',
      featuredImage: '',
      status: 'DRAFT',
      categoryIds: [],
      tagIds: [],
      locale: defaultPostLocale,
      metaTitle: '',
      metaDescription: '',
    });
  };

  const handleOpen = (post = null) => {
    if (categories.length === 0 || tags.length === 0) {
      loadTaxonomyData({ notifyOnError: true });
    }

    if (post) {
      setEditPost(post);
      setForm({
        title: post.title || '',
        content: post.content || '',
        excerpt: post.excerpt || '',
        featuredImage: post.featuredImage || '',
        status: post.status || 'DRAFT',
        categoryIds: post.categories?.map((c) => c.id) || [],
        tagIds: post.tags?.map((tag) => tag.id) || [],
        locale: post.locale || 'en',
        metaTitle: post.metaTitle || '',
        metaDescription: post.metaDescription || '',
      });
    } else {
      resetForm();
    }

    setDialogOpen(true);
  };

  const uploadImage = async (file) => {
    const uploadRes = await blogApi.uploadImage({
      contentType: file.type,
      fileName: file.name,
    });

    const {
      uploadUrl,
      publicUrl,
      uploadMode,
      key,
    } = uploadRes.data.data;

    if (uploadMode === 'direct') {
      const fileAsBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const directUploadRes = await blogApi.uploadImage({
        contentType: file.type,
        fileName: file.name,
        key,
        directUpload: true,
        dataBase64: fileAsBase64,
      });

      return directUploadRes.data.data.publicUrl;
    }

    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type,
      },
      body: file,
    });

    if (!uploadResponse.ok) {
      const responseText = await uploadResponse.text().catch(() => '');
      throw new Error(`Upload failed with status ${uploadResponse.status}. ${responseText}`.trim());
    }

    return publicUrl;
  };

  const handleFeaturedImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setImageUploading(true);
      const publicUrl = await uploadImage(file);
      setForm((prev) => ({ ...prev, featuredImage: publicUrl }));
      enqueueSnackbar(isFr ? 'Image téléversée.' : 'Image uploaded.', { variant: 'success' });
    } catch (err) {
      console.error('Image upload failed:', err);
      enqueueSnackbar(isFr ? 'Échec du téléversement de l’image.' : 'Image upload failed.', { variant: 'error' });
    } finally {
      setImageUploading(false);
      event.target.value = '';
    }
  };

  const handleEditorImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setImageUploading(true);
      const publicUrl = await uploadImage(file);
      setForm((prev) => ({ ...prev, content: `${prev.content}<p><img src="${publicUrl}" alt="" /></p>` }));

      enqueueSnackbar(isFr ? 'Image insérée dans le contenu.' : 'Image inserted into content.', { variant: 'success' });
    } catch (err) {
      console.error('Editor image upload failed:', err);
      enqueueSnackbar(isFr ? 'Échec du téléversement de l’image.' : 'Image upload failed.', { variant: 'error' });
    } finally {
      setImageUploading(false);
      event.target.value = '';
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;

    try {
      setCreatingCategory(true);
      const response = await blogApi.createCategory({ name: newCategoryName.trim() });
      setCategories((prev) => [...prev, response.data.data].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({ ...prev, categoryIds: [...prev.categoryIds, response.data.data.id] }));
      setNewCategoryName('');
      enqueueSnackbar(isFr ? 'Catégorie créée.' : 'Category created.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;

    try {
      setCreatingTag(true);
      const response = await blogApi.createTag({ name: newTagName.trim() });
      setTags((prev) => [...prev, response.data.data].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({ ...prev, tagIds: [...prev.tagIds, response.data.data.id] }));
      setNewTagName('');
      enqueueSnackbar(isFr ? 'Tag créé.' : 'Tag created.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setCreatingTag(false);
    }
  };

  const handleSave = async () => {
    const title = form.title.trim();
    if (!title) {
      enqueueSnackbar(isFr ? 'Le titre est requis.' : 'Title is required.', { variant: 'warning' });
      return;
    }

    if (!hasMeaningfulContent(form.content)) {
      enqueueSnackbar(isFr ? 'Le contenu est requis.' : 'Content is required.', { variant: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, title };
      if (editPost) {
        await blogApi.updatePost(editPost.id, payload);
      } else {
        await blogApi.createPost(payload);
      }

      enqueueSnackbar(isFr ? 'Article enregistré avec succès.' : 'Post saved successfully.', { variant: 'success' });
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(isFr ? 'Voulez-vous vraiment supprimer cet article ?' : 'Are you sure you want to delete this post?')) return;

    try {
      await blogApi.deletePost(id);
      enqueueSnackbar(isFr ? 'Article supprimé.' : 'Post deleted.', { variant: 'success' });
      fetchData();
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    }
  };

  const statusColor = {
    DRAFT: 'default',
    PUBLISHED: 'success',
    ARCHIVED: 'warning',
  };

  const blogColumns = [
    {
      id: 'title',
      accessorFn: (post) => `${post.title || ''} ${post.slug || ''}`.trim(),
      header: isFr ? 'Titre' : 'Title',
      meta: { label: isFr ? 'Titre' : 'Title' },
      cell: ({ row }) => (
        <Box sx={{ minWidth: 0, maxWidth: 330 }}>
          <Typography variant="body2" fontWeight={600} noWrap>{row.original.title}</Typography>
          <Typography variant="caption" color="text.secondary">/{row.original.slug}</Typography>
        </Box>
      ),
    },
    {
      id: 'status',
      accessorFn: (post) => post.status || '',
      header: isFr ? 'Statut' : 'Status',
      meta: { label: isFr ? 'Statut' : 'Status' },
      cell: ({ row }) => (
        <Chip
          label={statusLabels[row.original.status] || row.original.status || statusLabels.DRAFT}
          size="small"
          color={statusColor[row.original.status] || 'default'}
        />
      ),
    },
    {
      id: 'author',
      accessorFn: (post) => `${post.author?.firstName || ''} ${post.author?.lastName || ''}`.trim(),
      header: isFr ? 'Auteur' : 'Author',
      meta: { label: isFr ? 'Auteur' : 'Author' },
      cell: ({ row }) => <Typography variant="caption">{row.original.author?.firstName} {row.original.author?.lastName}</Typography>,
    },
    {
      id: 'categories',
      accessorFn: (post) => (post.categories || []).map((category) => category.name).join(', '),
      header: isFr ? 'Catégories' : 'Categories',
      meta: { label: isFr ? 'Catégories' : 'Categories' },
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', maxWidth: 240 }}>
          {(row.original.categories || []).map((category) => (
            <Chip key={category.id} label={category.name} size="small" variant="outlined" />
          ))}
        </Box>
      ),
    },
    {
      id: 'updated',
      accessorFn: (post) => post.updatedAt || post.publishedAt || post.createdAt || '',
      header: isFr ? 'Mis à jour' : 'Updated',
      meta: { label: isFr ? 'Mis à jour' : 'Updated' },
      cell: ({ row }) => (
        <Typography variant="caption">
          {formatDate(row.original.updatedAt || row.original.publishedAt || row.original.createdAt)}
        </Typography>
      ),
    },
    {
      id: 'actions',
      header: isFr ? 'Actions' : 'Actions',
      meta: { label: isFr ? 'Actions' : 'Actions' },
      enableSorting: false,
      enableColumnFilter: false,
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', minWidth: 140 }}>
          <IconButton size="small" href={`/blog/${row.original.slug}`} target="_blank"><Visibility fontSize="small" /></IconButton>
          <IconButton size="small" onClick={() => handleOpen(row.original)}><Edit fontSize="small" /></IconButton>
          <IconButton size="small" onClick={() => handleDelete(row.original.id)} color="error"><Delete fontSize="small" /></IconButton>
        </Box>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Helmet>
        <title>{t('admin.blog')} - {t('common.appName')}</title>
      </Helmet>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.2, sm: 0 }, mb: 3 }}>
        <Typography variant="h4" fontWeight={700}>{t('admin.blog')}</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => handleOpen()} sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}>
          {isFr ? 'Nouvel article' : 'New Post'}
        </Button>
      </Box>

      <AdminWidgetGrid pageKey="admin-blog" gap={2}>
        <AdminWidget id="blog-filters" colSpan={{ xs: 12 }}>
          <Box data-admin-widget-card sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder={isFr ? 'Rechercher des articles' : 'Search posts'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
              sx={{ flex: '1 1 280px', minWidth: { xs: '100%', sm: 240 } }}
            />
            <FormControl size="small" sx={{ flex: '1 1 190px', minWidth: { xs: '100%', sm: 180 } }}>
              <InputLabel>{isFr ? 'Statut' : 'Status'}</InputLabel>
              <Select
                value={statusFilter}
                label={isFr ? 'Statut' : 'Status'}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                <MenuItem value="DRAFT">{statusLabels.DRAFT}</MenuItem>
                <MenuItem value="PUBLISHED">{statusLabels.PUBLISHED}</MenuItem>
                <MenuItem value="ARCHIVED">{statusLabels.ARCHIVED}</MenuItem>
              </Select>
            </FormControl>
            <Button variant="outlined" onClick={() => { setPage(0); fetchData(); }}>
              {isFr ? 'Appliquer' : 'Apply'}
            </Button>
          </Box>
        </AdminWidget>

        <AdminWidget id="blog-table" colSpan={{ xs: 12 }}>
          <AdvancedDataTable
            columns={blogColumns}
            data={posts}
            loading={loading}
            loadingMessage={isFr ? 'Chargement des articles...' : 'Loading posts...'}
            emptyMessage={isFr ? 'Aucun article pour le moment.' : 'No blog posts yet.'}
            page={page}
            rowsPerPage={rowsPerPage}
            totalCount={total}
            onPageChange={setPage}
            onRowsPerPageChange={(nextRowsPerPage) => {
              setRowsPerPage(nextRowsPerPage);
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50, 100]}
            labelRowsPerPage={isFr ? 'Lignes par page :' : 'Rows per page:'}
            labelDisplayedRows={({ from, to, count }) => (
              isFr ? `${from}-${to} sur ${count !== -1 ? count : `plus de ${to}`}` : `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`
            )}
            csvFileName="admin-blog-posts.csv"
          />
        </AdminWidget>
      </AdminWidgetGrid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle>{editPost ? (isFr ? 'Modifier l’article' : 'Edit Post') : (isFr ? 'Créer un article' : 'Create Post')}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} md={8}>
              <TextField
                fullWidth
                label={isFr ? 'Titre' : 'Title'}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                sx={{ mb: 2 }}
              />

              <TextField
                fullWidth
                label={isFr ? 'Extrait' : 'Excerpt'}
                value={form.excerpt}
                onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                multiline
                rows={2}
                sx={{ mb: 2 }}
              />

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={600}>{isFr ? 'Contenu' : 'Content'}</Typography>
                <Button
                  component="label"
                  size="small"
                  startIcon={imageUploading ? <CircularProgress size={14} /> : <CloudUpload fontSize="small" />}
                  disabled={imageUploading}
                  sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}
                >
                  {isFr ? 'Insérer une image' : 'Insert Image'}
                  <input hidden type="file" accept="image/*" onChange={handleEditorImageUpload} />
                </Button>
              </Box>

              <TextField
                fullWidth
                label={isFr ? 'Contenu (HTML)' : 'Content (HTML)'}
                value={form.content}
                onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                multiline
                rows={12}
              />

              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label={isFr ? 'Meta titre (SEO)' : 'Meta Title (SEO)'}
                    value={form.metaTitle}
                    onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label={isFr ? 'Meta description (SEO)' : 'Meta Description (SEO)'}
                    value={form.metaDescription}
                    onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                  />
                </Grid>
              </Grid>
            </Grid>

            <Grid item xs={12} md={4}>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>{isFr ? 'Statut' : 'Status'}</InputLabel>
                <Select
                  value={form.status}
                  label={isFr ? 'Statut' : 'Status'}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <MenuItem value="DRAFT">{statusLabels.DRAFT}</MenuItem>
                  <MenuItem value="PUBLISHED">{statusLabels.PUBLISHED}</MenuItem>
                  <MenuItem value="ARCHIVED">{statusLabels.ARCHIVED}</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>{isFr ? 'Langue' : 'Locale'}</InputLabel>
                <Select
                  value={form.locale}
                  label={isFr ? 'Langue' : 'Locale'}
                  onChange={(e) => setForm((p) => ({ ...p, locale: e.target.value }))}
                >
                  <MenuItem value="en">{isFr ? 'Anglais' : 'English'}</MenuItem>
                  <MenuItem value="fr">{isFr ? 'Français' : 'French'}</MenuItem>
                </Select>
              </FormControl>

              <Typography variant="subtitle2" gutterBottom>{isFr ? 'Image à la une' : 'Featured Image'}</Typography>
              {form.featuredImage && (
                <Box
                  component="img"
                  src={form.featuredImage}
                  alt={isFr ? 'Image à la une' : 'Featured'}
                  sx={{ width: '100%', borderRadius: 1, mb: 1, maxHeight: 160, objectFit: 'cover' }}
                />
              )}
              <Button
                component="label"
                fullWidth
                variant="outlined"
                startIcon={imageUploading ? <CircularProgress size={14} /> : <CloudUpload />}
                disabled={imageUploading}
                sx={{ mb: 2 }}
              >
                {form.featuredImage ? (isFr ? 'Remplacer l’image' : 'Replace image') : (isFr ? 'Téléverser une image' : 'Upload image')}
                <input hidden type="file" accept="image/*" onChange={handleFeaturedImageUpload} />
              </Button>

              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>{isFr ? 'Catégories' : 'Categories'}</InputLabel>
                <Select
                  multiple
                  value={form.categoryIds}
                  label={isFr ? 'Catégories' : 'Categories'}
                  onChange={(e) => setForm((p) => ({ ...p, categoryIds: e.target.value }))}
                  renderValue={(selected) => selected
                    .map((id) => categories.find((c) => c.id === id)?.name)
                    .filter(Boolean)
                    .join(', ')}
                >
                  {categories.map((c) => (
                    <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Box sx={{ display: 'flex', gap: 1, mb: 2, flexDirection: { xs: 'column', sm: 'row' } }}>
                <TextField
                  fullWidth
                  size="small"
                  label={isFr ? 'Nouvelle catégorie' : 'New category'}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
                <Button
                  variant="outlined"
                  onClick={handleCreateCategory}
                  disabled={creatingCategory}
                  sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}
                >
                  {creatingCategory ? <CircularProgress size={16} /> : (isFr ? 'Ajouter' : 'Add')}
                </Button>
              </Box>

              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>{isFr ? 'Tags' : 'Tags'}</InputLabel>
                <Select
                  multiple
                  value={form.tagIds}
                  label={isFr ? 'Tags' : 'Tags'}
                  onChange={(e) => setForm((p) => ({ ...p, tagIds: e.target.value }))}
                  renderValue={(selected) => selected
                    .map((id) => tags.find((tag) => tag.id === id)?.name)
                    .filter(Boolean)
                    .join(', ')}
                >
                  {tags.map((tag) => (
                    <MenuItem key={tag.id} value={tag.id}>{tag.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Box sx={{ display: 'flex', gap: 1, flexDirection: { xs: 'column', sm: 'row' } }}>
                <TextField
                  fullWidth
                  size="small"
                  label={isFr ? 'Nouveau tag' : 'New tag'}
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                />
                <Button
                  variant="outlined"
                  onClick={handleCreateTag}
                  disabled={creatingTag}
                  sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}
                >
                  {creatingTag ? <CircularProgress size={16} /> : (isFr ? 'Ajouter' : 'Add')}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? <CircularProgress size={20} /> : t('common.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
