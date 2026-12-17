import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { DEFAULT_PROFILE } from '@/services/storage';
import { AppData } from '@/types/app';
import { getLocalDateKey } from '@/utils/calculations';

interface BackupEnvelope {
  app: 'parar-de-fumar';
  version: number;
  exportedAt: number;
  data: AppData;
}

export function serializeBackup(data: AppData): string {
  const envelope: BackupEnvelope = {
    app: 'parar-de-fumar',
    version: 1,
    exportedAt: Date.now(),
    data,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseAndValidateBackup(rawJson: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('O arquivo selecionado não é um JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de backup inválido.');
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.app === 'parar-de-fumar' && obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  if (!candidate.profile || typeof candidate.profile !== 'object') {
    throw new Error('Backup inválido: perfil do usuário não encontrado.');
  }

  const rawProfile = candidate.profile as Record<string, unknown>;
  if (typeof rawProfile.awakeHours !== 'number' || typeof rawProfile.dailyLimit !== 'number') {
    throw new Error('Backup inválido: configurações de rotina ausentes.');
  }

  return {
    profile: {
      ...DEFAULT_PROFILE,
      ...(rawProfile as Partial<AppData['profile']>),
      onboardingCompleted: true,
    },
    cigaretteLogs: Array.isArray(candidate.cigaretteLogs) ? candidate.cigaretteLogs : [],
    alternativeLogs: Array.isArray(candidate.alternativeLogs) ? candidate.alternativeLogs : [],
    resistanceLogs: Array.isArray(candidate.resistanceLogs) ? candidate.resistanceLogs : [],
    supportItems: Array.isArray(candidate.supportItems) ? candidate.supportItems : [],
    supportDoseLogs: Array.isArray(candidate.supportDoseLogs) ? candidate.supportDoseLogs : [],
  };
}

export async function exportBackupFile(
  data: AppData
): Promise<'shared' | 'web_unsupported'> {
  const dateKey = getLocalDateKey(Date.now());
  const json = serializeBackup(data);

  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') {
      return 'web_unsupported';
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `parar-de-fumar-backup-${dateKey}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return 'shared';
  }

  const file = new File(Paths.cache, `parar-de-fumar-backup-${dateKey}.json`);
  file.create({ overwrite: true });
  file.write(json);

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Compartilhamento de arquivo indisponível neste aparelho.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Salvar backup do Parar de Fumar',
  });

  return 'shared';
}

export async function pickAndParseBackupFile(): Promise<AppData | null> {
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') {
      return null;
    }
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        try {
          const text = await file.text();
          resolve(parseAndValidateBackup(text));
        } catch (err) {
          reject(err);
        }
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }

  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const picked = new File(result.assets[0].uri);
  const content = await picked.text();
  return parseAndValidateBackup(content);
}
