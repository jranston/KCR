(() => {
  const panel = document.querySelector('.course-panel');
  if (!panel || !window.L || !window.kcmCourse) return;

  const { segments, pins } = window.kcmCourse;
  const element = panel.querySelector('.course-map');
  const fallback = panel.querySelector('.course-static');
  const status = panel.querySelector('.course-map-status');
  element.hidden = false;

  try {
    const map = L.map(element, { scrollWheelZoom: false, zoomSnap: 0.25, maxZoom: 19 });
    const route = L.featureGroup().addTo(map);
    const markers = L.layerGroup().addTo(map);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(map);
    let tileAvailable = false;
    tiles.on('tileload', () => {
      tileAvailable = true;
      status.textContent = '';
    });
    tiles.on('tileerror', () => {
      if (!tileAvailable) status.textContent = 'Background map unavailable. The route overlay and downloads are available.';
    });

    segments.forEach(({ name, review, points }) => {
      L.polyline(points, { color: '#fff', weight: 9, interactive: false }).addTo(route);
      L.polyline(points, { color: review ? '#9b263f' : '#001b33', weight: 5,
        dashArray: review ? '7 7' : null, bubblingMouseEvents: false })
        .bindTooltip(review ? name + ' · alignment to confirm' : name).addTo(route);
    });

    const arrows = L.layerGroup().addTo(map);
    function drawArrows() {
      arrows.clearLayers();
      for (const { direction, points } of segments) {
        const projected = points.map(point => map.latLngToLayerPoint(point));
        const lengths = projected.slice(1).map((point, index) => point.distanceTo(projected[index]));
        let remaining = lengths.reduce((total, length) => total + length, 0) / 2;
        if (remaining < 22) continue;
        const index = lengths.findIndex(length => {
          if (remaining <= length) return true;
          remaining -= length;
          return false;
        });
        const a = projected[index];
        const vector = projected[index + 1].subtract(a);
        const angle = Math.atan2(vector.y, vector.x) * 180 / Math.PI + (direction === 'back' ? 180 : 0);
        const at = a.add(vector.multiplyBy(remaining / lengths[index]));
        L.marker(map.layerPointToLatLng(at), {
          interactive: false, keyboard: false, zIndexOffset: -1000,
          icon: L.divIcon({ className: '', iconSize: [24, 24], html:
            '<span aria-hidden="true" style="display:block;text-align:center;border-radius:100%;background:#001b33;color:white;font:bold 20px/24px sans-serif;transform:rotate(' +
            angle + 'deg)">' + (direction === 'both' ? '↔' : '→') + '</span>' })
        }).addTo(arrows);
      }
    }

    function fitCourse() {
      map.fitBounds(route.getBounds(), { padding: [26, 26], maxZoom: 14 });
      drawArrows();
    }

    function selectCourse(value) {
      const full = value === 'full';
      element.setAttribute('aria-label', 'Interactive ' + (full ? 'Full' : 'Half') + ' Marathon course map');
      panel.querySelector('[data-course-lap]').hidden = !full;
      for (const details of panel.querySelectorAll('[data-course-directions]')) {
        details.hidden = details.dataset.courseDirections !== value;
      }
      markers.clearLayers();
      for (const { key, name, point, detail } of pins) {
        if (key === 'L' && !full) continue;
        const pinClass = { S: 'start', L: 'lap', F: 'finish', T: 'turn' }[key];
        const offset = { S: -37, L: 29, F: 0, T: 0 }[key];
        const offsetFromRoad = key === 'S' || key === 'L';
        if (offsetFromRoad) {
          L.circleMarker(point, { radius: 3, fillColor: '#001b33', fillOpacity: 1, color: '#fff',
            weight: 1, interactive: false }).addTo(markers);
        }
        const icon = L.divIcon({ className: '', iconSize: [30, 30],
          iconAnchor: [offsetFromRoad ? -14 : 15, 15 - offset],
          popupAnchor: [0, -16],
          html: '<span class="course-pin course-key-' + pinClass + '" aria-hidden="true">' + key + '</span>' });
        const content = document.createElement('p');
        const title = document.createElement('strong');
        title.textContent = name;
        content.append(title, document.createElement('br'), detail);
        const marker = L.marker(point, { icon, title }).bindPopup(content).addTo(markers);
        marker.getElement().setAttribute('aria-label', name);
      }
    }

    panel.querySelector('.course-picker').addEventListener('change', ({ target }) => selectCourse(target.value));
    panel.querySelector('.course-reset').addEventListener('click', fitCourse);
    map.on('zoomend', drawArrows);
    map.on('resize', fitCourse);
    fitCourse();
    selectCourse(panel.querySelector('.course-picker input:checked').value);
    panel.querySelector('.course-picker').hidden = false;
    panel.querySelector('.course-map-actions').hidden = false;
    fallback.hidden = true;
  } catch (error) {
    element.hidden = true;
    console.error('Course map could not load', error);
  }
})();
