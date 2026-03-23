# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Local Achievements

### Overview

- Achievements are stored in AsyncStorage key `achievements:v1`.
- Puzzle clear hooks run in `app/(tabs)/play/[category].tsx`.
- Multiple unlocks are shown in a modal queue.

### Files

- `lib/achievements/definitions.ts`: achievement definitions.
- `lib/achievements/localStore.ts`: local unlock/progress persistence.
- `lib/achievements/evaluate.ts`: pure evaluation logic from game result.
- `components/modals/AchievementUnlockedModal.tsx`: unlocked modal UI.
- `app/(tabs)/play/[category].tsx`: clear hook + queue handling.

## Android Play Games Achievements (PGS)

### Behavior

- Local achievements are still source of truth.
- Android only: after local unlock/increment, PGS unlock/increment is attempted.
- If authentication/network fails, errors are ignored and gameplay continues.
- iOS keeps local achievement UI only.

### Setup

1. Set Play Games app id env:

```bash
EXPO_PUBLIC_PLAY_GAMES_APP_ID=YOUR_REAL_GAMES_APP_ID
```

2. Fill each achievement `playGamesId` in `lib/achievements/definitions.ts` when available.

3. Generate native project with plugin:

```bash
npx expo prebuild --platform android --clean
```

### Dev Build / Test

Build and install Android dev build:

```bash
eas build -p android --profile development
```

or

```bash
npx expo run:android
```

### Play Console checklist

- Add tester Google accounts in Play Console (Play Games Services + app testing track).
- Publish PGS config and achievements in test-ready state.
- Install app from internal testing track (or matching signed build).
- Ensure device has the tester Google account logged in.
- Clear a puzzle and verify local unlock UI + PGS achievement update.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Windows release AAB build

If release build fails with a lint cache file lock on Windows, stop daemons first and run bundle:

```bash
cd android
.\gradlew --stop
.\gradlew bundleRelease
```
