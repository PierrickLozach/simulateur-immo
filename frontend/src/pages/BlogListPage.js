import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  alpha, Box, Typography, Card, CardContent, CardMedia,
  Grid, Paper,
  Chip, TextField, InputAdornment, Pagination, CircularProgress,
} from '@mui/material';
import { Search } from '@mui/icons-material';
import MainLayout from '../components/Layout/MainLayout';
import { blogApi } from '../utils/api';

function toAbsoluteUrl(baseUrl, value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw, `${baseUrl}/`).toString();
  } catch (_) {
    return '';
  }
}

function toIsoDate(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString();
}

export default function BlogListPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const appName = t('common.appName');
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const selectedCategoryName = categories.find((cat) => cat.slug === selectedCategory)?.name;

  const baseUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin.replace(/\/+$/, '');
    }
    const configured = String(process.env.APP_URL || 'http://localhost:3000').trim();
    try {
      return new URL(configured).toString().replace(/\/+$/, '');
    } catch (_) {
      return 'http://localhost:3000';
    }
  }, []);
  const canonicalUrl = `${baseUrl}/blog`;
  const pageDescription = isFr
    ? 'Dernières actualités, tutoriels et analyses.'
    : 'Latest news, tutorials, and insights.';

  const blogSchema = useMemo(() => {
    const itemListElement = posts.map((post, index) => {
      const postUrl = `${baseUrl}/blog/${post.slug}`;
      const imageUrl = toAbsoluteUrl(baseUrl, post.featuredImage);
      const authorName = [post.author?.firstName, post.author?.lastName].filter(Boolean).join(' ').trim();

      return {
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'BlogPosting',
          '@id': `${postUrl}#blogposting`,
          url: postUrl,
          headline: post.title,
          description: post.excerpt || '',
          datePublished: toIsoDate(post.publishedAt),
          ...(imageUrl ? { image: imageUrl } : {}),
          ...(authorName
            ? {
                author: {
                  '@type': 'Person',
                  name: authorName,
                },
              }
            : {}),
        },
      };
    });

    const graph = [
      {
        '@type': 'WebPage',
        '@id': canonicalUrl,
        url: canonicalUrl,
        name: `${t('blog.title')} - ${appName}`,
        description: pageDescription,
        inLanguage: isFr ? 'fr' : 'en',
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isFr ? 'Accueil' : 'Home',
            item: `${baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t('blog.title'),
            item: canonicalUrl,
          },
        ],
      },
      {
        '@type': 'Blog',
        '@id': `${canonicalUrl}#blog`,
        url: canonicalUrl,
        name: `${appName} Blog`,
        description: pageDescription,
        inLanguage: isFr ? 'fr' : 'en',
        publisher: {
          '@type': 'Organization',
          name: appName,
          url: `${baseUrl}/`,
        },
      },
    ];

    if (itemListElement.length > 0) {
      graph.push({
        '@type': 'ItemList',
        '@id': `${canonicalUrl}#list`,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        numberOfItems: itemListElement.length,
        itemListElement,
      });
    }

    return {
      '@context': 'https://schema.org',
      '@graph': graph,
    };
  }, [appName, baseUrl, canonicalUrl, isFr, pageDescription, posts, t]);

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

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const params = { page, limit: 9 };
        if (search) params.search = search;
        if (selectedCategory) params.category = selectedCategory;

        const [postsRes, catsRes] = await Promise.all([
          blogApi.listPosts(params),
          blogApi.listCategories(),
        ]);
        setPosts(postsRes.data.data);
        setTotalPages(postsRes.data.pagination?.totalPages || 1);
        setCategories(catsRes.data.data);
      } catch (err) {
        console.error('Failed to load blog:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, search, selectedCategory]);

  return (
    <MainLayout navbarVariant="landing">
      <Helmet>
        <title>{t('blog.title')} - {t('common.appName')}</title>
        <meta name="description" content={pageDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`${t('blog.title')} - ${appName}`} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <script type="application/ld+json">
          {JSON.stringify(blogSchema)}
        </script>
      </Helmet>

      <Box sx={{ mb: 4 }}>
        <Typography variant="h2" gutterBottom>
          {t('blog.title')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 820, mb: 2.5 }}>
          {isFr
            ? 'Notes d’ingénierie, mises à jour produit et playbooks concrets pour opérer un SaaS moderne.'
            : 'Engineering notes, release updates, and practical playbooks for operating a modern SaaS.'}
        </Typography>

        <Paper
          sx={(theme) => ({
            p: { xs: 2, md: 2.4 },
            borderRadius: 0,
            border: '1px solid',
            borderColor: alpha(theme.palette.text.primary, 0.12),
          })}
        >
          <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              placeholder={t('blog.search')}
              size="small"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              InputProps={{
                startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment>,
              }}
              sx={{ flex: { xs: '1 1 100%', md: '0 0 320px' } }}
            />
            <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
              <Chip
                label={isFr ? 'Tous' : 'All'}
                size="small"
                variant={!selectedCategory ? 'filled' : 'outlined'}
                color={!selectedCategory ? 'primary' : 'default'}
                onClick={() => { setSelectedCategory(''); setPage(1); }}
                clickable
              />
              {categories.map((cat) => (
                <Chip
                  key={cat.id}
                  label={cat.name}
                  size="small"
                  variant={selectedCategory === cat.slug ? 'filled' : 'outlined'}
                  color={selectedCategory === cat.slug ? 'primary' : 'default'}
                  onClick={() => { setSelectedCategory(cat.slug); setPage(1); }}
                  clickable
                />
              ))}
            </Box>
            {selectedCategoryName && (
              <Typography variant="caption" color="text.secondary" sx={{ ml: { xs: 0.2, md: 'auto' } }}>
                {isFr ? `Filtré par ${selectedCategoryName}` : `Filtering by ${selectedCategoryName}`}
              </Typography>
            )}
          </Box>
        </Paper>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : posts.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant="h6" color="text.secondary">
            {t('blog.noPosts')}
          </Typography>
        </Box>
      ) : (
        <>
          <Grid container spacing={3}>
            {posts.map((post) => {
              const visibleCategories = post.categories?.slice(0, 2) || [];
              const remainingCategories = (post.categories?.length || 0) - visibleCategories.length;

              return (
                <Grid item xs={12} sm={6} md={4} key={post.id}>
                  <Card
                    component={Link}
                    to={`/blog/${post.slug}`}
                    sx={(theme) => ({
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      textDecoration: 'none',
                      border: '1px solid',
                      borderColor: alpha(theme.palette.text.primary, 0.12),
                      borderRadius: 0,
                      overflow: 'hidden',
                      transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                      '&:hover': {
                        borderColor: alpha(theme.palette.primary.main, 0.35),
                        boxShadow: `0 16px 34px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.24 : 0.1)}`,
                      },
                    })}
                  >
                    {post.featuredImage && (
                      <CardMedia
                        component="img"
                        height="184"
                        image={post.featuredImage}
                        alt={post.title}
                      />
                    )}
                    <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.15, p: 2.3 }}>
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {visibleCategories.map((cat) => (
                          <Chip key={cat.id} label={cat.name} size="small" variant="outlined" />
                        ))}
                        {remainingCategories > 0 && <Chip size="small" label={`+${remainingCategories}`} variant="outlined" />}
                      </Box>
                      <Typography
                        variant="h6"
                        fontWeight={650}
                        color="text.primary"
                        sx={{
                          lineHeight: 1.35,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {post.title}
                      </Typography>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          flex: 1,
                          minHeight: 48,
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {post.excerpt}
                      </Typography>
                      <Box
                        sx={(theme) => ({
                          pt: 1.1,
                          mt: 0.2,
                          borderTop: '1px solid',
                          borderColor: alpha(theme.palette.text.primary, 0.1),
                        })}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(post.publishedAt)}
                          {post.author && ` · ${post.author.firstName} ${post.author.lastName}`}
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, p) => setPage(p)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}
    </MainLayout>
  );
}
