/* ChargeTide: native Bluetooth and background reading for the Android app.
   On the web this file does nothing. In the Android app it gives the page the
   same Bluetooth calls Chrome offers, using the app's own Bluetooth instead. */
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  window.CT_NATIVE = true;

  const reg = (window.capacitorExports && window.capacitorExports.registerPlugin) || C.registerPlugin;
  if (!reg) { window.CT_btErr = 'Capacitor core missing'; return; }
  const BLE = reg('BluetoothLe');
  const CAR = reg('CarData');
  let ready = false;
  async function init() {
    if (!ready) { await BLE.initialize({ androidNeverForLocation: false }); ready = true; }
  }
  const full = u => typeof u === 'number'
    ? '0000' + u.toString(16).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb'
    : String(u).toLowerCase();
  // the dongle link itself belongs to the app's one background reader. The page only asks it for things,
  // so nothing else in the app can ever talk to the dongle at the same time
  let latest = null, lastGone = 0;
  const gone = () => {
    const d = latest, n = Date.now();
    if (!d || n - lastGone < 1500) return;
    lastGone = n; d.gatt.connected = false;
    (d._ev.gattserverdisconnected || []).forEach(f => f({ target: d }));
  };
  try { const l = CAR.addListener('linkGone', gone); if (l && l.catch) l.catch(() => {}); } catch (e) {}
  function makeDevice(deviceId, name) {
    const ev = {};
    const dev = {
      id: deviceId, name, _ev: ev,
      addEventListener(t, f) { (ev[t] = ev[t] || []).push(f); },
      gatt: {
        connected: false,
        async connect() {
          await init();
          latest = dev;
          const r = await CAR.linkConnect({ addr: deviceId });
          dev.gatt.connected = true;
          return {
            async getPrimaryServices() {
              return ((r && r.services) || []).map(s => ({ uuid: full(s.uuid), async getCharacteristics() { return (s.characteristics || []).map(c => ({ uuid: full(c.uuid), properties: c.properties || {} })); } }));
            }
          };
        },
        disconnect() { CAR.linkClose({}).catch(() => {}); }
      }
    };
    return dev;
  }
  window.CT_link = {
    open: (svc, notify, write, reply) => CAR.linkOpen({ svc, notify, write, reply: !!reply }),
    // h: the part of the vehicle this is meant for. The reader refuses it if the dongle is set to any other
    cmd: (c, ms, sync, h) => CAR.linkCmd({ c, ms, sync: !!sync, h: h || '' }),
    settings(cfg) { try { CAR.linkSettings({ cfg: JSON.stringify(cfg) }).catch(() => {}); } catch (e) {} },
    touch() { try { CAR.linkSettings({ touch: true }).catch(() => {}); } catch (e) {} },
    gps(on) { try { CAR.linkSettings({ gps: !!on }).catch(() => {}); } catch (e) {} },
    mode(mode, cfg) { try { CAR.linkMode({ mode, ...(cfg ? { cfg: JSON.stringify(cfg) } : {}) }).catch(() => {}); } catch (e) {} },
    async take() { const r = await CAR.linkTake({}); return JSON.parse((r && r.data) || '{}'); }
  };

  const nativeBt = {
    async requestDevice(o) {
      await init();
      const r = await BLE.requestDevice({ optionalServices: ((o && o.optionalServices) || []).map(full), displayMode: 'list' });
      return makeDevice(r.deviceId, r.name);
    },
    // the app can reconnect to a dongle it has used before without the picker
    async savedDevice(id, name) { await init(); return makeDevice(id, name); },
    // when the saved link keeps failing, search for the dongle afresh, as picking it from the list does
    async scanFor(id, name, ms) {
      await init();
      let found = null;
      try {
        await BLE.requestLEScan({ allowDuplicates: false }, r => {
          const d = r && r.device;
          if (!found && d && (d.deviceId === id || (name && (d.name === name || r.localName === name)))) found = d;
        });
      } catch (e) { return null; }
      const end = Date.now() + (ms || 8000);
      while (!found && Date.now() < end) await new Promise(r => setTimeout(r, 250));
      try { await BLE.stopLEScan(); } catch (e) {}
      return found ? makeDevice(found.deviceId, found.name || name) : null;
    }
  };
  try { Object.defineProperty(navigator, 'bluetooth', { value: nativeBt, configurable: true, writable: true }); }
  catch (e) { window.CT_btErr = String(e); }

  /* background reading: the app's own background service, with a small notification */
  window.CT_bg = {
    async start() {
      try { const p = await reg('LocalNotifications').checkPermissions(); if (p.display !== 'granted') await reg('LocalNotifications').requestPermissions(); } catch (e) {}
      try { const r = await CAR.serviceStart({ body: 'Reading your vehicle' }); return (r && r.err) || ''; }
      catch (e) { return 'Could not start background reading: ' + (e && e.message || e); }
    },
    async update(body) { CAR.serviceText({ body: String(body) }).catch(() => {}); },
    async stop() { CAR.serviceStop({}).catch(() => {}); }
  };

  /* GPS: use the phone's own location service, which keeps working with the screen off */
  const GEO = reg('Geolocation');
  try {
    const watches = {};let n = 0;
    const geo = {
      watchPosition(ok, err) {
        const id = ++n;
        (async () => {
          try { const p = await GEO.checkPermissions(); if (p.location !== 'granted') await GEO.requestPermissions({ permissions: ['location'] }); } catch (e) {}
          try { watches[id] = await GEO.watchPosition({ enableHighAccuracy: true, interval: 1000, minimumUpdateInterval: 1000, timeout: 20000 }, (pos, e) => { if (pos) ok(pos); else if (e && err) err(e); }); }
          catch (e) { if (err) err(e); }
        })();
        return id;
      },
      clearWatch(id) { if (watches[id]) { GEO.clearWatch({ id: watches[id] }).catch(() => {}); delete watches[id]; } },
      getCurrentPosition(ok, err) { GEO.getCurrentPosition({ enableHighAccuracy: true }).then(ok, e => err && err(e)); }
    };
    Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true, writable: true });
  } catch (e) { window.CT_geoErr = String(e); }

  /* alerts that pop up on the phone */
  const LN = reg('LocalNotifications');let alertId = 100;
  window.CT_alert = (title, body, urgent) => {
    (async () => {
      try { const p = await LN.checkPermissions(); if (p.display !== 'granted') await LN.requestPermissions(); } catch (e) {}
      const note = { id: ++alertId, title, body, largeBody: body, smallIcon: 'ic_stat_chargetide' };   // largeBody: the whole note shows when it is opened out
      // safety warnings get their own channel, so the phone pops them up over whatever is on screen
      if (urgent) try { await LN.createChannel({ id: 'safety', name: 'Safety warnings', description: 'Shown straight away, even while driving', importance: 5, visibility: 1, vibration: true }); note.channelId = 'safety'; } catch (e) {}
      try { await LN.schedule({ notifications: [note] }); } catch (e) {}
    })();
  };

  /* the charge timer: held by Android, so it goes off with the app closed */
  const TMID = 90;
  window.CT_timer = {
    async set(at, title, body) {
      let shown = true, exact = true;
      try { let p = await LN.checkPermissions(); if (p.display !== 'granted') p = await LN.requestPermissions(); shown = p.display === 'granted'; } catch (e) {}
      try { exact = (await LN.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) {}
      try { await LN.createChannel({ id: 'charge', name: 'Charge timer', description: '5 minutes before the estimated end of a charge', importance: 5, visibility: 1, vibration: true }); } catch (e) {}
      try { await LN.cancel({ notifications: [{ id: TMID }] }); } catch (e) {}
      await LN.schedule({ notifications: [{ id: TMID, title, body, channelId: 'charge', smallIcon: 'ic_stat_chargetide', schedule: { at: new Date(at), allowWhileIdle: true } }] });
      return { shown, exact };
    },
    cancel() { LN.cancel({ notifications: [{ id: TMID }] }).catch(() => {}); },
    async exact() { try { return (await LN.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) { return true; } },
    allow() { return LN.changeExactNotificationSetting().catch(() => {}); }
  };

  /* Android Auto: pass the live figures to the car screen */
  window.CT_car = {
    // the phone's own timer drives reading every 2 seconds, so it keeps pace with the screen off
    // slow: every 30 seconds and lets the phone sleep, used while the vehicle is off
    tick(on, slow) { try { CAR.tick({ on: !!on, slow: !!slow }).catch(() => {}); } catch (e) {} },
    keepScreen(on) { try { CAR.keepScreen({ on: !!on }).catch(() => {}); } catch (e) {} },
    // a log file the user picks once, such as one in OneDrive
    pickLog(which, name) { return CAR.pickLog({ which: which || 'log', name: name || '' }); },
    openLog(which) { return CAR.openLog({ which: which || 'log' }); },
    // trips in cars with no dongle, and the trips file two phones can share
    paired: async () => ((await CAR.paired({})) || {}).list || [],
    cars(list) { try { CAR.cars({ cars: JSON.stringify(list || []) }).catch(() => {}); } catch (e) {} },
    drives: async () => JSON.parse(((await CAR.drives({})) || {}).data || '{}'),
    drivesSaved: ids => CAR.drivesSaved({ ids: JSON.stringify(ids) }),
    location: async ask => ((await (ask ? CAR.askLocation({}) : CAR.location({}))) || {}).state || 'none',
    tripsFile: async () => ((await CAR.logFile({ which: 'trips' })) || {}).name || '',
    readTrips: async () => ((await CAR.readTrips({})) || {}).text || '',
    writeTrips: text => CAR.writeLog({ which: 'trips', text }),
    forgetTrips: () => CAR.forgetTrips({}),
    // the van's own Bluetooth names, so the phone can wake the app for the van only, even when locked
    vanBt(names) { try { CAR.vanBt({ names: (names || []).join('\n') }).catch(() => {}); } catch (e) {} },
    logFile() { return CAR.logFile(); },
    writeLog(text) { return CAR.writeLog({ text: String(text || '') }); },
    status(cls, text) { try { CAR.status({ cls: String(cls || ''), text: String(text || '') }).catch(() => {}); } catch (e) {} },
    data(d) {
      const kw = d.kw;
      const power = kw == null ? '–' : kw < -0.5 ? (d.chg ? 'Charging ' : 'Regen ') + Math.abs(kw).toFixed(1) + ' kW' : kw > 0.5 ? 'Using ' + kw.toFixed(1) + ' kW' : 'Idle';
      try { CAR.data({
        soc: d.soc == null ? '–' : d.soc.toFixed(0) + '%',
        miles: d.miles == null ? '–' : d.miles + ' miles',
        power, speed: d.spd == null ? '–' : Math.round(d.spd / 1.609) + ' mph'
      }).catch(() => {}); } catch (e) {}
    }
  };
})();
