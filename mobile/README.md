# VitalPlate — React Native (Expo) Mobile App

This folder contains the complete **React Native + Expo + TypeScript** mobile app for **VitalPlate**, connected directly to your Firebase Auth and PostgreSQL backend (with zero dummy data).

## 1. Publish the backend first
The shared URL (`https://ais-pre-adclw4nhtsfxjqg7wvdk56-193201926017.asia-east1.run.app`) returns `404` until you click **Publish** in AI Studio.
1. Click **Publish** to deploy the live backend API and web app.
2. Confirm Email/Password sign-in is enabled in **Firebase Console → Authentication → Sign-in method**.

## 2. Run on your phone with Expo Go
```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```
Scan the QR code with **Expo Go** on Android or the Camera app on iPhone.

## 3. Build a real downloadable Android `.apk` (EAS Build)
```bash
cd mobile
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
When the cloud build finishes, Expo prints a direct link and QR code to **download and install the `.apk`** on any Android phone.
