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
  const FG = reg('ForegroundService');
  let ready = false;
  async function init() {
    if (!ready) { await BLE.initialize({ androidNeverForLocation: false }); ready = true; }
  }
  const full = u => typeof u === 'number'
    ? '0000' + u.toString(16).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb'
    : String(u).toLowerCase();
  const toView = h => {
    h = String(h || '').replace(/[^0-9a-f]/gi, '');
    const b = new Uint8Array(h.length >> 1);
    for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
    return new DataView(b.buffer);
  };
  const toHex = d => Array.from(d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d), x => x.toString(16).padStart(2, '0')).join('');

  function makeChar(deviceId, service, c) {
    const uuid = full(c.uuid), handlers = [];
    const ch = {
      uuid, properties: c.properties || {}, value: null,
      addEventListener(t, f) { if (t === 'characteristicvaluechanged') handlers.push(f); },
      async startNotifications() {
        await BLE.addListener('notification|' + deviceId + '|' + service + '|' + uuid, e => {
          ch.value = toView(e && e.value);
          handlers.forEach(f => f({ target: ch }));
        });
        await BLE.startNotifications({ deviceId, service, characteristic: uuid });
      },
      writeValue: d => BLE.write({ deviceId, service, characteristic: uuid, value: toHex(d) }),
      writeValueWithoutResponse: d => BLE.writeWithoutResponse({ deviceId, service, characteristic: uuid, value: toHex(d) })
    };
    return ch;
  }

  // one disconnect listener per dongle for the whole app, however many times it reconnects;
  // a loss is passed only to the newest connection, and only once
  const latest = {}, listening = {};
  async function listenOnce(deviceId) {
    if (listening[deviceId]) return;
    listening[deviceId] = true;
    let lastAt = 0;
    await BLE.addListener('disconnected|' + deviceId, () => {
      const d = latest[deviceId], n = Date.now();
      if (!d || n - lastAt < 1500) return;
      lastAt = n;
      d.gatt.connected = false;
      (d._ev.gattserverdisconnected || []).forEach(f => f({ target: d }));
    });
  }
  function makeDevice(deviceId, name) {
    const ev = {};
    const dev = {
      id: deviceId, name, _ev: ev,
      addEventListener(t, f) { (ev[t] = ev[t] || []).push(f); },
      gatt: {
        connected: false,
        async connect() {
          await init();
          latest[deviceId] = dev;
          await listenOnce(deviceId);
          await BLE.connect({ deviceId, timeout: 15000 });
          dev.gatt.connected = true;
          return {
            async getPrimaryServices() {
              const r = await BLE.getServices({ deviceId });
              return (r.services || []).map(s => {
                const su = full(s.uuid);
                return { uuid: su, async getCharacteristics() { return (s.characteristics || []).map(c => makeChar(deviceId, su, c)); } };
              });
            }
          };
        },
        disconnect() { BLE.disconnect({ deviceId }).catch(() => {}); }
      }
    };
    return dev;
  }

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

  /* background reading: a small notification keeps the app running */
  let fgOn = false, stopHandler = null;
  FG.addListener('notificationTapped', () => { FG.moveToForeground().catch(() => {}); }).catch(() => {});
  FG.addListener('buttonClicked', () => { if (stopHandler) stopHandler(); }).catch(() => {});
  window.CT_bg = {
    onStop(f) { stopHandler = f; },
    async start() {
      if (fgOn) return '';
      try { const p = await FG.checkPermissions(); if (p.display !== 'granted') await FG.requestPermissions(); } catch (e) {}
      try {
        await FG.startForegroundService({
          id: 1, title: 'ChargeTide', body: 'Reading your van', smallIcon: 'ic_stat_chargetide',
          serviceType: 8, silent: true, buttons: [{ id: 1, title: 'Stop' }]
        });
        fgOn = true; return '';
      } catch (e) { return 'Could not start background reading: ' + (e && e.message || e); }
    },
    async update(body) { if (fgOn) FG.updateForegroundService({ id: 1, title: 'ChargeTide', body, smallIcon: 'ic_stat_chargetide', silent: true, buttons: [{ id: 1, title: 'Stop' }] }).catch(() => {}); },
    async stop() { fgOn = false; FG.stopForegroundService().catch(() => {}); }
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
      const note = { id: ++alertId, title, body, smallIcon: 'ic_stat_chargetide' };
      // safety warnings get their own channel, so the phone pops them up over whatever is on screen
      if (urgent) try { await LN.createChannel({ id: 'safety', name: 'Safety warnings', description: 'Shown straight away, even while driving', importance: 5, visibility: 1, vibration: true }); note.channelId = 'safety'; } catch (e) {}
      try { await LN.schedule({ notifications: [note] }); } catch (e) {}
    })();
  };

  /* Android Auto: pass the live figures to the car screen */
  const CAR = reg('CarData');
  window.CT_car = {
    // the phone's own timer drives reading every 2 seconds, so it keeps pace with the screen off
    // slow: every 30 seconds and lets the phone sleep, used while the vehicle is off
    tick(on, slow) { try { CAR.tick({ on: !!on, slow: !!slow }).catch(() => {}); } catch (e) {} },
    keepScreen(on) { try { CAR.keepScreen({ on: !!on }).catch(() => {}); } catch (e) {} },
    // the phone's own recorder: reads the dongle while the page is frozen
    rec(on, addr, svc, chr, hdr, cra) { try { CAR.rec({ on: !!on, addr, svc, chr, hdr, cra }).catch(() => {}); } catch (e) {} },
    async take() { const r = await CAR.recTake(); return JSON.parse((r && r.data) || '{}'); },
    // a log file the user picks once, such as one in OneDrive
    pickLog() { return CAR.pickLog(); },
    openLog() { return CAR.openLog(); },
    // the van's own Bluetooth names, so the phone can wake the app for the van only, even when locked
    vanBt(names) { try { CAR.vanBt({ names: (names || []).join('\n') }).catch(() => {}); } catch (e) {} },
    logFile() { return CAR.logFile(); },
    writeLog(text) { return CAR.writeLog({ text: String(text || '') }); },
    status(cls, text) { try { CAR.status({ cls: String(cls || ''), text: String(text || '') }).catch(() => {}); } catch (e) {} },
    data(d) {
      const kw = d.kw;
      const power = kw == null ? '–' : kw < -0.5 ? ((d.spd || 0) > 3 ? 'Regen ' : 'Charging ') + Math.abs(kw).toFixed(1) + ' kW' : kw > 0.5 ? 'Using ' + kw.toFixed(1) + ' kW' : 'Idle';
      try { CAR.data({
        soc: d.soc == null ? '–' : d.soc.toFixed(0) + '%',
        miles: d.miles == null ? '–' : d.miles + ' miles',
        power, speed: d.spd == null ? '–' : Math.round(d.spd / 1.609) + ' mph'
      }).catch(() => {}); } catch (e) {}
    }
  };
})();
