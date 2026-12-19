import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.youjia.APUSHify',
  appName: 'APUSHify',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DEFAULT',
    },
    GoogleAuth: {
      scopes: ['profile', 'email'],
      serverClientId: '887108495033-mh4sbmeah6h1bgvmsqetvafdduvp60o3.apps.googleusercontent.com',
      androidClientId: '887108495033-o71umvj4iadi80emitr8vn3jms0alv8c.apps.googleusercontent.com',
      iosClientId: '887108495033-n1a6mcbd3ivorc97nubtg88a5r3ih1sp.apps.googleusercontent.com',
      forceCodeForRefreshToken: false,
    },
  },
};

export default config;
