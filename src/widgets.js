// -----------------------------------------------------------------------------
// Dashboard widgets. The manifest `widgets` field declares the identity of each
// widget; at runtime the integration returns a DECLARATIVE content that the core
// renders with its own theme and translations. Each entry of WIDGETS is keyed by
// the widget `key` and exposes `get` and, optionally, `action` (see index.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { busStop } from './devices/busStop.js';
import { loadTimetable, upcomingDepartures } from './timetable.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const NEXT_DEPARTURES_WIDGET = 'next_departures';

// Keys of the `button` actions the content declares.
const ACTIONS = { REFRESH: 'refresh' };

const NO_BUS = {
  en: 'No departure planned soon',
  fr: 'Aucun départ prévu prochainement',
  de: 'Bald keine Abfahrt geplant',
  es: 'No hay salidas previstas pronto',
};

function badgeColor(minutes) {
  if (minutes <= 2) {
    return WIDGET_COLORS.DANGER;
  }
  return minutes <= 10 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL;
}

export const NEXT_DEPARTURES = {
  async get(gladys, { config }) {
    logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET}`);
    const timetable = await loadTimetable(config);
    const departures = await upcomingDepartures(config);
    const components = [
      { type: 'text', text: timetable.stopName.slice(0, 40), variant: 'heading' },
      {
        type: 'value',
        label: { en: 'Next bus', fr: 'Prochain bus', de: 'Nächster Bus', es: 'Próximo autobús' },
        icon: 'clock',
        device_feature: await busStop.nextMinutesFeatureId(gladys, config),
      },
    ];
    if (departures.length === 0) {
      components.push({ type: 'text', text: NO_BUS, variant: 'body' });
    } else {
      components.push({
        type: 'card-list',
        display: 'list',
        items: departures.map((departure) => ({
          title: `${departure.line} → ${departure.destination}`.slice(0, 60),
          subtitle: departure.time,
          badge: { text: `${departure.minutes} min`, color: badgeColor(departure.minutes) },
        })),
      });
    }
    components.push({
      type: 'button',
      label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
      icon: 'refresh-cw',
      style: 'secondary',
      action: { key: ACTIONS.REFRESH },
    });
    // The minutes move every minute: pull again at that pace.
    return { ttl_seconds: 60, components };
  },

  // After a successful action the core drops the cached content and every open
  // dashboard refetches it.
  async action(gladys, { actionKey, config }) {
    logger.info(`onWidgetAction <- ${NEXT_DEPARTURES_WIDGET}.${actionKey}`);
    if (actionKey === ACTIONS.REFRESH) {
      await loadTimetable(config, { force: true });
      return {
        en: 'Timetable updated.',
        fr: 'Horaires mis à jour.',
        de: 'Fahrplan aktualisiert.',
        es: 'Horarios actualizados.',
      };
    }
    throw new Error(`Unknown widget action: ${actionKey}`);
  },
};

export const WIDGETS = { [NEXT_DEPARTURES_WIDGET]: NEXT_DEPARTURES };

/**
 * Freshness nudge: ask the core to re-pull every widget NOW (e.g. after a
 * config change) instead of waiting for the content TTL.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
