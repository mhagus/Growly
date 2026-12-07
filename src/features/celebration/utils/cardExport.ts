import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

export interface SaveToGalleryResult {
  saved: boolean;
  permissionRestricted: boolean;
  message: string;
}

function triggerWebDownload(uri: string, filename = 'growly-celebration-card.png'): boolean {
  if (typeof document === 'undefined' || !uri) {
    return false;
  }

  const anchor = document.createElement('a');
  anchor.href = uri;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return true;
}

/**
 * Captures the celebration card View ref to a sharp PNG URI (tmpfile on native, data-uri on web).
 */
export async function captureCardToUri(
  viewRef: RefObject<ComponentRef<typeof View> | null>,
): Promise<string> {
  if (!viewRef.current) {
    throw new Error('Preview kartu belum siap untuk di-capture.');
  }

  if (Platform.OS === 'web') {
    try {
      return await captureRef(viewRef, {
        format: 'png',
        quality: 1,
        result: 'data-uri',
      });
    } catch {
      throw new Error(
        'Ekspor gambar otomatis belum tersedia di browser ini. Kamu tetap bisa mengambil screenshot langsung dari preview kartu di atas.',
      );
    }
  }

  return captureRef(viewRef, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });
}

/**
 * Opens the native OS share sheet for the captured PNG URI, or triggers Web Share / PNG download in browser.
 */
export async function shareCardImage(uri: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      uri.startsWith('data:')
    ) {
      try {
        const response = await fetch(uri);
        const blob = await response.blob();
        const file = new File([blob], 'growly-celebration-card.png', {
          type: 'image/png',
        });

        if (
          typeof navigator.canShare !== 'function' ||
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: 'Kartu Pencapaian Growly',
            files: [file],
          });
          return;
        }
      } catch {
        // Fallback to direct file download below
      }
    }

    if (triggerWebDownload(uri)) {
      return;
    }

    throw new Error(
      'Fitur berbagi langsung belum didukung browser ini. Silakan ambil screenshot kartu secara manual.',
    );
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error(
      'Fitur berbagi tidak tersedia di perangkat ini.',
    );
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    dialogTitle: 'Bagikan Kartu Pencapaian Growly',
  });
}

/**
 * Requests write-only media permission and saves the captured PNG to the device gallery.
 * On Web, triggers direct browser PNG download instead of calling native MediaLibrary.
 */
export async function saveCardToGallery(
  uri: string,
): Promise<SaveToGalleryResult> {
  if (Platform.OS === 'web') {
    if (triggerWebDownload(uri)) {
      return {
        saved: true,
        permissionRestricted: false,
        message: 'Kartu berhasil diunduh sebagai file PNG di browser!',
      };
    }

    return {
      saved: false,
      permissionRestricted: false,
      message:
        'Unduh otomatis tidak didukung di browser ini. Silakan ambil screenshot preview kartu secara manual.',
    };
  }

  try {
    const permission = await requestPermissionsAsync(true);
    if (permission.status !== 'granted') {
      return {
        saved: false,
        permissionRestricted: true,
        message:
          'Izin menyimpan ke galeri belum diberikan. Kamu tetap bisa menyimpan gambar melalui tombol Bagikan Kartu.',
      };
    }

    await Asset.create(uri);
    return {
      saved: true,
      permissionRestricted: false,
      message: 'Kartu berhasil disimpan ke galeri perangkat!',
    };
  } catch {
    return {
      saved: false,
      permissionRestricted: true,
      message:
        'Penyimpanan langsung ke galeri dibatasi di lingkungan Expo Go ini. Gunakan tombol Bagikan Kartu untuk menyimpan gambar.',
    };
  }
}
