const config = {
  appId: 'com.sololeveling.workout',
  appName: 'SOLO LEVELING',
  webDir: 'dist',
  backgroundColor: '#050811',
  android: {
    allowMixedContent: false,
    backgroundColor: '#050811',
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
    },
  },
};

export default config;
