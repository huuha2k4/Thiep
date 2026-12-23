import { Injectable, Module } from '@nestjs/common';
import { StorageModule } from '../cards/storage.module';
import { StorageService } from '../cards/storage.service';
import type { UserProfile } from './user-profile';

const internalPrefix = 'tigris:';

export function avatarKey(profile: Pick<UserProfile, 'id' | 'avatarUrl'>) {
  if (!profile.avatarUrl?.startsWith(internalPrefix)) return undefined;
  const prefix = 'avatars/' + profile.id + '/';
  const key = profile.avatarUrl.slice(internalPrefix.length);
  return key.startsWith(prefix) && /^[a-f0-9-]{36}\.webp$/.test(key.slice(prefix.length)) ? key : undefined;
}

export function avatarReference(key: string) {
  return internalPrefix + key;
}

@Injectable()
export class ProfilePresenter {
  constructor(private readonly storage: StorageService) {}

  async present(profile: UserProfile): Promise<UserProfile> {
    if (!profile.avatarUrl?.startsWith(internalPrefix)) return profile;
    const key = avatarKey(profile);
    const avatarUrl = key
      ? await this.storage.signRead({ objectKey: key, mimeType: 'image/webp' }, false).catch(() => null)
      : null;
    return { ...profile, avatarUrl };
  }
}

@Module({ imports: [StorageModule], providers: [ProfilePresenter], exports: [ProfilePresenter] })
export class ProfilePresenterModule {}
