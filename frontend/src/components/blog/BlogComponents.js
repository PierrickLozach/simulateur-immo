import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Typography, Chip, Card, CardContent, CardMedia, Avatar } from '@mui/material';

/**
 * Blog post card for list views.
 */
export function BlogPostCard({ post }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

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

  return (
    <Card
      component={Link}
      to={`/blog/${post.slug}`}
      sx={{
        height: '100%', display: 'flex', flexDirection: 'column',
        textDecoration: 'none', transition: 'transform 0.2s, box-shadow 0.2s',
        '&:hover': { transform: 'translateY(-4px)', boxShadow: 4 },
      }}
    >
      {post.featuredImage && (
        <CardMedia component="img" height="200" image={post.featuredImage} alt={post.title} />
      )}
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', gap: 0.5, mb: 1, flexWrap: 'wrap' }}>
          {post.categories?.map((cat) => (
            <Chip key={cat.id} label={cat.name} size="small" variant="outlined" />
          ))}
        </Box>
        <Typography variant="h6" fontWeight={600} gutterBottom color="text.primary">
          {post.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, flex: 1 }}>
          {post.excerpt}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem', bgcolor: 'primary.main' }}>
            {post.author?.firstName?.[0] || 'A'}
          </Avatar>
          <Typography variant="caption" color="text.secondary">
            {post.author?.firstName} {post.author?.lastName}
            {post.publishedAt && ` · ${formatDate(post.publishedAt)}`}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

/**
 * Category filter chips.
 */
export function CategoryFilter({ categories, selected, onSelect }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <Chip
        label={isFr ? 'Tous' : 'All'}
        variant={!selected ? 'filled' : 'outlined'}
        color={!selected ? 'primary' : 'default'}
        onClick={() => onSelect('')}
        clickable
      />
      {categories.map((cat) => (
        <Chip
          key={cat.id}
          label={cat.name}
          variant={selected === cat.slug ? 'filled' : 'outlined'}
          color={selected === cat.slug ? 'primary' : 'default'}
          onClick={() => onSelect(cat.slug)}
          clickable
        />
      ))}
    </Box>
  );
}
