import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.saanidhya.templecommunity',
  appName: 'Saanidhya',
  webDir: 'dist',
  android: {
    backgroundColor: '#fff8f1',
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
}

export default config
