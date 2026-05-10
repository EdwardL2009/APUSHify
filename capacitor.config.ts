import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.youjia.apushify',
  appName: 'APUSHify',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
