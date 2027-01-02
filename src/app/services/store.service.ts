import { Injectable } from '@angular/core';

export enum StoreItem {
  AUTH_TOKEN = 'auth_token',
  READER_SETTINGS = 'reader_settings',
}

@Injectable({
  providedIn: 'root',
})
export class StoreService {
  getItem(item: StoreItem) {
    return localStorage.getItem(item);
  }

  setItem(item: StoreItem, value: string) {
    localStorage.setItem(item, value);
  }

  removeItem(item: StoreItem) {
    localStorage.removeItem(item);
  }
}
