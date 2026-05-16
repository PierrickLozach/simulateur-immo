const path = require('path');
const Dotenv = require('dotenv-webpack');
const isDev = process.env.NODE_ENV !== 'production';

module.exports = {
  entry: './src/server/index.js',
  target: 'node',
  output: {
    path: path.resolve(__dirname, 'dist/server'),
    filename: 'index.js',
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
              ['@babel/preset-env', { targets: { node: '20' } }],
              ['@babel/preset-react', { runtime: 'automatic' }],
            ],
          },
        },
      },
      {
        test: /\.css$/,
        use: 'null-loader',
      },
    ],
  },
  plugins: [
    new Dotenv({
      path: '../.env',
      systemvars: true,
      silent: true,
    }),
  ],
  resolve: {
    extensions: ['.js', '.jsx', '.json'],
  },
  externals: {
    // Don't bundle node_modules for server
  },
  devtool: isDev ? 'source-map' : false,
};
