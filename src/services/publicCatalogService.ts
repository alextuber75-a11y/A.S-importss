import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  PublicCatalogItem,
  PublicStoreInfoDoc,
  PublicStorefrontDoc,
} from '../types/erp';

export function subscribePublicCatalog(
  onItems: (items: PublicCatalogItem[]) => void,
  onStoreInfo?: (info: PublicStoreInfoDoc | null) => void,
  onStorefrontConfig?: (config: PublicStorefrontDoc | null) => void
): () => void {
  const catalogQuery = query(
    collection(db, 'public_catalog'),
    where('publicado', '==', true)
  );

  const unsubCatalog = onSnapshot(
    catalogQuery,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as PublicCatalogItem)
        .filter((item) => item.publicado === true);
      onItems(items);
    },
    (err) => {
      console.warn('Vitrine pública aguardando catálogo:', err.message);
      onItems([]);
    }
  );

  let unsubStore: (() => void) | undefined;
  if (onStoreInfo) {
    unsubStore = onSnapshot(
      doc(db, 'public_store_info', 'store_main'),
      (snap) => {
        onStoreInfo(snap.exists() ? (snap.data() as PublicStoreInfoDoc) : null);
      },
      () => {
        onStoreInfo(null);
      }
    );
  }

  let unsubStorefront: (() => void) | undefined;
  if (onStorefrontConfig) {
    unsubStorefront = onSnapshot(
      doc(db, 'public_storefront', 'published'),
      (snap) => {
        onStorefrontConfig(
          snap.exists() ? (snap.data() as PublicStorefrontDoc) : null
        );
      },
      () => {
        onStorefrontConfig(null);
      }
    );
  }

  return () => {
    unsubCatalog();
    unsubStore?.();
    unsubStorefront?.();
  };
}
