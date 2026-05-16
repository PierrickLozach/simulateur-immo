const path = require('path');
const fs = require('fs');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const Dotenv = require('dotenv-webpack');
const { InjectManifest } = require('workbox-webpack-plugin');
const ReactRefreshWebpackPlugin = require('@pmmmwh/react-refresh-webpack-plugin');

const isDev = process.env.NODE_ENV !== 'production';
const isFastRefreshEnabled = isDev && process.env.FAST_REFRESH !== 'false';

class DevBuildMetaPlugin {
  apply(compiler) {
    compiler.hooks.done.tap('DevBuildMetaPlugin', (stats) => {
      if (!compiler.options.output?.path) return;
      const metaPath = path.join(compiler.options.output.path, 'dev-build-meta.json');
      const payload = {
        buildId: Date.now(),
        hash: stats.hash,
      };
      fs.writeFile(metaPath, JSON.stringify(payload), (error) => {
        if (error) {
          // eslint-disable-next-line no-console
          console.warn('Failed to write dev build metadata:', error.message);
        }
      });
    });
  }
}

module.exports = {
  entry: './src/client/index.js',
  output: {
    path: path.resolve(__dirname, 'dist/client'),
    filename: isDev ? '[name].js' : '[name].[contenthash].js',
    chunkFilename: isDev ? '[name].chunk.js' : '[name].[contenthash].chunk.js',
    publicPath: '/',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: [
              ['@babel/preset-env', { targets: { browsers: ['>0.3%', 'not dead'] } }],
              ['@babel/preset-react', { runtime: 'automatic' }],
            ],
            plugins: [
              isFastRefreshEnabled && require.resolve('react-refresh/babel'),
            ].filter(Boolean),
          },
        },
      },
      {
        test: /\.css$/,
        use: [
          isDev ? 'style-loader' : MiniCssExtractPlugin.loader,
          'css-loader',
          'postcss-loader',
        ],
      },
      {
        test: /\.(png|jpg|jpeg|gif|svg|ico|webp)$/,
        type: 'asset/resource',
        generator: {
          filename: 'assets/images/[name].[hash][ext]',
        },
      },
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/,
        type: 'asset/resource',
        generator: {
          filename: 'assets/fonts/[name].[hash][ext]',
        },
      },
    ],
  },
  plugins: [
    new Dotenv({
      path: '../.env',
      systemvars: true,
      silent: true,
    }),
    new HtmlWebpackPlugin({
      template: './public/index.html',
      meta: {
        viewport: 'width=device-width, initial-scale=1',
        description: 'Base SaaS Portal - Modern SaaS Platform',
      },
    }),
    new MiniCssExtractPlugin({
      filename: isDev ? '[name].css' : '[name].[contenthash].css',
    }),
    new CopyWebpackPlugin({
      patterns: [
        { from: 'public/manifest.json', to: '.' },
        { from: 'public/favicon.ico', to: '.' },
        { from: 'public/locales', to: 'locales' },
        { from: 'public/icons', to: 'icons' },
        { from: 'public/offline.html', to: '.' },
      ],
    }),
    ...(isFastRefreshEnabled ? [new ReactRefreshWebpackPlugin({ overlay: false })] : []),
    ...(!isDev
      ? [
          new InjectManifest({
            swSrc: './public/sw.js',
            swDest: 'sw.js',
          }),
        ]
      : [new DevBuildMetaPlugin()]),
  ],
  resolve: {
    extensions: ['.js', '.jsx', '.json'],
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@components': path.resolve(__dirname, 'src/components'),
      '@pages': path.resolve(__dirname, 'src/pages'),
      '@hooks': path.resolve(__dirname, 'src/hooks'),
      '@contexts': path.resolve(__dirname, 'src/contexts'),
      '@utils': path.resolve(__dirname, 'src/utils'),
      '@theme': path.resolve(__dirname, 'src/theme'),
      '@i18n': path.resolve(__dirname, 'src/i18n'),
    },
  },
  devServer: {
    port: 3007,
    hot: false,
    liveReload: false,
    historyApiFallback: true,
    allowedHosts: 'all',
    proxy: [
      {
        context: ['/api'],
        target: 'http://backend:3008',
        changeOrigin: true,
      },
    ],
  },
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        mui: {
          test: /[\\/]node_modules[\\/]@mui[\\/]/,
          name: 'mui',
          priority: 30,
          enforce: true,
        },
        charts: {
          test: /[\\/]node_modules[\\/](recharts|d3-|internmap|victory-vendor)[\\/]/,
          name: 'charts',
          priority: 25,
          enforce: true,
        },
        editor: {
          test: /[\\/]node_modules[\\/](react-quill-new|quill|parchment)[\\/]/,
          name: 'editor',
          priority: 25,
          enforce: true,
        },
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendor',
          priority: 10,
          reuseExistingChunk: true,
        },
      },
    },
    runtimeChunk: 'single',
  },
  devtool: isDev ? 'eval-source-map' : false,
};
