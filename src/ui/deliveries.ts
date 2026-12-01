import { t, type TKey } from '../i18n';
import { getProfile } from '../services/session';
import type { StickerId } from '../game/stickers';
import { BOOK_RETURN_REWARD, POSTCARD_PRICE } from '../game/play/library';
import { BREAD_DELIVERY_REWARD } from '../game/play/bakery';
import { EGG_DELIVERY_REWARD } from '../game/play/eggStand';
import { h } from './dom';
import { euro } from './money';

/** The delivery jobs: where you pick it up, where it goes, what you get, and its sticker. */
const JOBS: { emoji: string; key: string; reward: number; sticker: StickerId }[] = [
  { emoji: '📚', key: 'books', reward: BOOK_RETURN_REWARD, sticker: 'bookCourier' },
  { emoji: '🥖', key: 'bread', reward: BREAD_DELIVERY_REWARD, sticker: 'breadCourier' },
  { emoji: '✉️', key: 'postcard', reward: -POSTCARD_PRICE, sticker: 'postcard' },
  { emoji: '🥚', key: 'eggs', reward: EGG_DELIVERY_REWARD, sticker: 'eggCourier' },
];

/**
 * 🧺 Delivery board (from the home menu): the delivery jobs in big rows, each with where to start,
 * where to bring it, the reward, and a ✓ once you have its sticker. So kids can find them all.
 */
export function openDeliveries() {
  const close = () => overlay.remove();
  const have = getProfile()?.stickers ?? [];
  const overlay = h('div', { class: 'quality-picker' },
    h('div', { class: 'card quality-card settings-card deliveries-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🧺 ${t('deliveriesTitle')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      h('p', { class: 'deliveries-intro' }, t('deliveriesIntro')),
      h('ul', { class: 'delivery-list' }, ...JOBS.map((j) => {
        const done = have.includes(j.sticker);
        return h('li', { class: `delivery-row ${done ? 'done' : ''}` },
          h('span', { class: 'delivery-emoji' }, j.emoji),
          h('div', { class: 'delivery-text' },
            h('b', {}, t(`dlv_${j.key}` as TKey)),
            h('small', {}, `📍 ${t(`dlv_${j.key}_from` as TKey)} → ${t(`dlv_${j.key}_to` as TKey)}`),
          ),
          h('span', { class: 'delivery-reward' }, j.reward > 0 ? `+${euro(j.reward)}` : euro(-j.reward)),
          h('span', { class: 'delivery-check', 'aria-label': done ? t('deliveryDone') : '' }, done ? '✅' : '⬜'),
        );
      })),
    ),
  );
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
  return close;
}
