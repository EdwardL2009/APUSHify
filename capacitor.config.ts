import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.youjia.apushify',
  appName: 'APUSHify',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Once hosted, you can point this to your Firebase/GitHub URL to fix the localhost redirect issue
    // url: 'https://apushify.web.app',
    // cleartext: true
  },
  plugins: {
    GoogleAuth: {
      scopes: ['profile', 'email'],
      serverClientId: '887108495033-mh4sbmeah6h1bgvmsqetvafdduvp60o3.apps.googleusercontent.com',
      forceCodeForRefreshToken: false,
    },
  },
};

export default config;
