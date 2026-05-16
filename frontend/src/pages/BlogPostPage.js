import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  alpha, Box, Typography, Chip, CircularProgress, Divider, Avatar, Breadcrumbs,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import DOMPurify from 'dompurify';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';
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

export default function BlogPostPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const appName = t('common.appName');
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  const canonicalUrl = post ? `${baseUrl}/blog/${post.slug}` : `${baseUrl}/blog/${slug}`;
  const postSchema = useMemo(() => {
    if (!post) return null;

    const imageUrl = toAbsoluteUrl(baseUrl, post.featuredImage) || `${baseUrl}/icons/icon-512.png`;
    const datePublished = toIsoDate(post.publishedAt) || toIsoDate(new Date().toISOString());
    const dateModified = toIsoDate(post.updatedAt) || datePublished;
    const authorName = [post.author?.firstName, post.author?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();

    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': canonicalUrl,
          url: canonicalUrl,
          name: post.metaTitle || post.title,
          description: post.metaDescription || post.excerpt || '',
          inLanguage: post.locale || (isFr ? 'fr' : 'en'),
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${baseUrl}/#website`,
            url: `${baseUrl}/`,
            name: appName,
          },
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
              item: `${baseUrl}/blog`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: post.title,
              item: canonicalUrl,
            },
          ],
        },
        {
          '@type': 'BlogPosting',
          '@id': `${canonicalUrl}#blogposting`,
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': canonicalUrl,
          },
          headline: post.title,
          description: post.metaDescription || post.excerpt || '',
          image: [imageUrl],
          datePublished,
          dateModified,
          author: authorName
            ? {
                '@type': 'Person',
                name: authorName,
              }
            : {
                '@type': 'Organization',
                name: appName,
              },
          publisher: {
            '@type': 'Organization',
            name: appName,
            logo: {
              '@type': 'ImageObject',
              url: `${baseUrl}/icons/icon-192.png`,
            },
          },
          articleSection: (post.categories || []).map((category) => category.name).filter(Boolean),
          keywords: (post.tags || []).map((tag) => tag.name).filter(Boolean).join(', '),
          url: canonicalUrl,
          inLanguage: post.locale || (isFr ? 'fr' : 'en'),
        },
      ],
    };
  }, [appName, baseUrl, canonicalUrl, isFr, post, t]);

  const formatDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(isFr ? 'fr-FR' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const response = await blogApi.getPost(slug);
        setPost(response.data.data);
      } catch (err) {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [slug]);

  if (loading) {
    return (
      <MainLayout maxWidth="md" navbarVariant="landing">
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  if (error || !post) {
    return (
      <MainLayout maxWidth="md" navbarVariant="landing">
        <Box sx={{ py: 8, textAlign: 'center', flex: 1 }}>
          <Typography variant="h4">{isFr ? 'Article introuvable' : 'Post Not Found'}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
            {isFr
              ? 'L’article que vous recherchez n’existe pas ou a été supprimé.'
              : 'The post you\'re looking for doesn\'t exist or has been removed.'}
          </Typography>
          <Chip component={Link} to="/blog" label={isFr ? '← Retour au blog' : '← Back to Blog'} clickable color="primary" />
        </Box>
      </MainLayout>
    );
  }

  return (
    <MainLayout maxWidth="md" navbarVariant="landing">
      <Helmet>
        <title>{post.metaTitle || post.title} - {t('common.appName')}</title>
        <meta name="description" content={post.metaDescription || post.excerpt || ''} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.excerpt || ''} />
        <meta property="og:url" content={canonicalUrl} />
        {post.featuredImage && <meta property="og:image" content={toAbsoluteUrl(baseUrl, post.featuredImage)} />}
        {postSchema && (
          <script type="application/ld+json">
            {JSON.stringify(postSchema)}
          </script>
        )}
      </Helmet>

      <SurfacePanel
        sx={(theme) => ({
          p: { xs: 2.4, md: 3.3 },
          borderRadius: 5,
          backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.88)} 0%, ${theme.palette.background.paper} 100%)`,
        })}
      >
        <Breadcrumbs sx={{ mb: 3 }}>
          <Typography component={Link} to="/" color="text.secondary" sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}>
            {isFr ? 'Accueil' : 'Home'}
          </Typography>
          <Typography component={Link} to="/blog" color="text.secondary" sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}>
            {t('blog.title')}
          </Typography>
          <Typography color="text.primary">{post.title}</Typography>
        </Breadcrumbs>

        {post.featuredImage && (
          <Box
            component="img"
            src={post.featuredImage}
            alt={post.title}
            sx={{
              width: '100%',
              height: 'auto',
              aspectRatio: '16 / 9',
              maxHeight: 400,
              objectFit: 'cover',
              borderRadius: 3,
              mb: 3,
              display: 'block',
            }}
          />
        )}

        <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
          {post.categories?.map((cat) => (
            <Chip key={cat.id} label={cat.name} size="small" color="primary" variant="outlined" component={Link} to={`/blog?category=${cat.slug}`} clickable />
          ))}
        </Box>

        <Typography variant="h3" fontWeight={700} gutterBottom>
          {post.title}
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
          <Avatar sx={{ bgcolor: 'primary.main' }}>
            {post.author?.firstName?.[0] || 'A'}
          </Avatar>
          <Box>
            <Typography variant="subtitle2" fontWeight={600}>
              {post.author?.firstName} {post.author?.lastName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDate(post.publishedAt)}
            </Typography>
          </Box>
        </Box>

        <Divider sx={{ mb: 4 }} />

        <Box
          sx={{
            '& h1': { fontSize: '2rem', fontWeight: 700, mb: 2, mt: 4 },
            '& h2': { fontSize: '1.5rem', fontWeight: 600, mb: 2, mt: 3 },
            '& h3': { fontSize: '1.25rem', fontWeight: 600, mb: 1.5, mt: 3 },
            '& p': { mb: 2, lineHeight: 1.8, color: 'text.secondary' },
            '& img': { maxWidth: '100%', borderRadius: 2, my: 2 },
            '& a': { color: 'primary.main' },
            '& code': { bgcolor: 'action.hover', px: 0.5, borderRadius: 0.5, fontSize: '0.9em' },
            '& pre': { bgcolor: 'action.hover', p: 2, borderRadius: 2, overflow: 'auto', mb: 2 },
            '& blockquote': { borderLeft: '4px solid', borderColor: 'primary.main', pl: 2, ml: 0, fontStyle: 'italic' },
            '& ul, & ol': { pl: 3, mb: 2 },
            '& li': { mb: 0.5, lineHeight: 1.8 },
          }}
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(post.content) }}
        />

        <Divider sx={{ my: 4 }} />

        {post.tags?.length > 0 && (
          <Box sx={{ mb: 4 }}>
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
              {t('blog.tags')}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {post.tags.map((tag) => (
                <Chip key={tag.id} label={tag.name} size="small" variant="outlined" />
              ))}
            </Box>
          </Box>
        )}

        <Chip component={Link} to="/blog" icon={<ArrowBack />} label={isFr ? 'Retour au blog' : 'Back to Blog'} clickable variant="outlined" />
      </SurfacePanel>
    </MainLayout>
  );
}
