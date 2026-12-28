import {
  Laptop,
  Monitor,
  Smartphone,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import type { DownloadTargetKey } from "./model";
import * as m from "../../paraglide/messages.js";

export interface PlatformAction {
  key: DownloadTargetKey;
  label: string;
  primary: boolean;
}

export interface DownloadPlatform {
  key: string;
  name: string;
  icon: LucideIcon;
  requirement: string;
  actions: readonly PlatformAction[];
}

// Evaluate translated labels at render time, never at module initialization.
export function getDownloadPlatforms(): {
  desktop: DownloadPlatform[];
  mobile: DownloadPlatform[];
} {
  return {
    desktop: [
      {
        key: "macos",
        name: "macOS",
        icon: Laptop,
        requirement: m.download_macos_req(),
        actions: [
          { key: "macos-arm64", label: m.download_macos_arm(), primary: true },
          { key: "macos-x64", label: m.download_macos_intel(), primary: false },
        ],
      },
      {
        key: "windows",
        name: "Windows",
        icon: Monitor,
        requirement: m.download_windows_req(),
        actions: [
          {
            key: "windows-x64",
            label: m.download_windows_x64(),
            primary: true,
          },
          {
            key: "windows-arm64",
            label: m.download_windows_arm(),
            primary: false,
          },
        ],
      },
      {
        key: "linux",
        name: "Linux",
        icon: Terminal,
        requirement: m.download_linux_req(),
        actions: [
          {
            key: "linux-appimage",
            label: m.download_linux_appimage(),
            primary: true,
          },
          { key: "linux-deb", label: m.download_linux_deb(), primary: false },
        ],
      },
    ],
    mobile: [
      {
        key: "ios",
        name: "iOS",
        icon: Smartphone,
        requirement: m.download_ios_req(),
        actions: [
          {
            key: "ios-app-store",
            label: m.download_ios_store(),
            primary: true,
          },
        ],
      },
      {
        key: "android",
        name: "Android",
        icon: Smartphone,
        requirement: m.download_android_req(),
        actions: [
          {
            key: "android-apk",
            label: m.download_android_apk(),
            primary: true,
          },
          {
            key: "android-google-play",
            label: m.download_android_play(),
            primary: false,
          },
        ],
      },
    ],
  };
}
