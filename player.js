// YouTube only counts a view when the visitor presses its own play button. So a paused player is
// loaded behind each picture, and the picture lets the tap through to it. If a player is not ready,
// or a keyboard is used, the video is started by code instead.
(function () {
  var stage = document.getElementById('stage');
  var now = document.getElementById('now');
  var player = document.getElementById('player');
  var back = document.getElementById('back');
  var source = null; // the card to return to
  var active = null; // the YT.Player of the video on the page, once the API has it
  var api = null;
  var counted = {};

  // Note a play or a button press in GoatCounter, once per visit to the page.
  function track(name, title) {
    if (counted[name] || !window.goatcounter || !window.goatcounter.count) return;
    counted[name] = true;
    window.goatcounter.count({ path: name, title: title, event: true });
  }
  function trackPlay(box) {
    var card = box === stage ? null : box.closest('li');
    if (card) track('play-short-' + card.dataset.id, card.querySelector('h3').textContent);
    else if (current()) track('play-video-' + current().dataset.id, current().dataset.title);
  }
  // YouTube's player API, fetched when the first player is needed.
  function loadApi() {
    api = api || new Promise(function (done) {
      window.onYouTubeIframeAPIReady = done;
      var script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.append(script);
    });
    return api;
  }
  // Mobile browsers may refuse to start a video with sound. Start it muted and offer the sound.
  function startMuted(player, f) {
    player.mute();
    player.playVideo();
    var box = f.closest('#player') ? stage : f.closest('li');
    if (box.parentNode.querySelector('.unmute')) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'unmute';
    button.textContent = 'Tap for sound';
    button.addEventListener('click', function () { player.unMute(); button.remove(); });
    if (box === stage) box.after(button); else box.append(button);
  }
  function control(f) {
    loadApi().then(function () {
      if (!f.isConnected) return; // another video was chosen meanwhile
      var player = new YT.Player(f, { events: {
        onReady: function () {
          active = player;
          if (document.activeElement === f || document.activeElement === document.body) focusPlayer(f);
          // In case the browser blocked it before the API was listening: -1 unstarted, 5 cued.
          setTimeout(function () {
            if (f.isConnected && [-1, 5].indexOf(player.getPlayerState()) !== -1) startMuted(player, f);
          }, 1500);
        },
        onStateChange: function (event) { if (event.data === 1 && f.isConnected) trackPlay(f.closest('#stage') || f.closest('.frame')); },
        onAutoplayBlocked: function () { startMuted(player, f); }
      } });
    });
  }
  // Keep the keyboard in the player, so Space and the arrow keys work.
  // Focus has to reach the document inside the frame, which only exists once it has loaded.
  function focusPlayer(f) {
    if (!f.isConnected) return;
    f.blur(); // focusing an already focused frame does nothing
    f.focus({ preventScroll: true });
    f.contentWindow.focus();
  }
  function startPlayer(f) {
    f.focus({ preventScroll: true });
    f.addEventListener('load', function () { focusPlayer(f); }, { once: true });
    control(f);
  }
  function clearPlayer() {
    active = null;
    document.querySelectorAll('.unmute').forEach(function (b) { b.remove(); });
  }

  // A paused player waits behind the picture.
  function prepare(box, id, title) {
    var warm = { id: id, player: null, ready: false };
    var f = frame(id, title, false);
    f.className = 'warm';
    f.tabIndex = -1;
    box.warm = warm;
    box.prepend(f);
    loadApi().then(function () {
      if (!f.isConnected) return;
      warm.player = new YT.Player(f, { events: {
        onReady: function () { warm.ready = true; box.classList.add('ready'); },
        onStateChange: function (event) { if (event.data === 1 && box.warm === warm) started(box); },
        onAutoplayBlocked: function () { startMuted(warm.player, f); }
      } });
    });
  }
  function discard(box) {
    var f = box.querySelector('iframe');
    if (f) f.remove();
    box.warm = null;
    box.classList.remove('ready');
  }
  function pause(player) {
    if ([1, 3].indexOf(player.getPlayerState()) !== -1) player.pauseVideo();
  }
  // A waiting player started, most often from a tap on it: show it and stop the others.
  function started(box) {
    trackPlay(box);
    if (box === stage) {
      stopShorts();
      var poster = stage.querySelector('.poster');
      if (poster) poster.remove();
    } else {
      var card = box.closest('li');
      stopShorts(card);
      stopMain();
      if (!card.classList.contains('playing')) {
        card.classList.add('playing');
        scrollTo(card, 'nearest');
      }
    }
    active = box.warm.player;
  }
  // Load players only for videos that are on or near the screen.
  var near = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var box = entry.target;
      if (!entry.isIntersecting || box.warm) return;
      near.unobserve(box);
      if (box.querySelector('iframe')) return;
      if (box === stage) {
        var thumb = current();
        if (thumb) prepare(stage, thumb.dataset.id, thumb.dataset.title);
      } else {
        var card = box.closest('li');
        prepare(box, card.dataset.id, card.querySelector('h3').textContent);
      }
    });
  }, { rootMargin: '300px' });

  function frame(id, title, autoplay) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=' + (autoplay ? 1 : 0) + '&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    f.title = title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    return f;
  }
  function find(id) { return document.querySelector('a.thumb[data-id="' + CSS.escape(id) + '"]'); }
  function scrollTo(el, block) {
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: block });
  }

  // Top player: a still picture until played.
  function show(id, play) {
    var thumb = find(id);
    if (!thumb) return false;
    var title = thumb.dataset.title;
    clearPlayer();
    var poster = null;
    var warm = stage.warm;
    if (!play) {
      poster = document.createElement('a');
      poster.className = 'poster';
      poster.href = 'https://youtube.com/watch?v=' + id;
      poster.setAttribute('aria-label', 'Play: ' + title);
      poster.append(thumb.querySelector('img').cloneNode(), thumb.querySelector('.badge').cloneNode(true));
    }
    if (warm && warm.ready) {
      // The player stays in place: moving or replacing it would reload it.
      var old = stage.querySelector('.poster');
      if (old) old.remove();
      stage.querySelector('iframe').title = title;
      if (play) {
        active = warm.player;
        if (warm.id === id) warm.player.playVideo(); else warm.player.loadVideoById(id);
      } else {
        pause(warm.player);
        if (warm.id !== id) warm.player.cueVideoById(id);
        stage.append(poster);
      }
      warm.id = id;
    } else if (play) {
      discard(stage);
      var f = frame(id, title, true);
      stage.replaceChildren(f);
      startPlayer(f);
    } else {
      discard(stage);
      stage.replaceChildren(poster);
      near.observe(stage);
    }
    now.textContent = title;
    document.querySelectorAll('a.thumb').forEach(function (a) { a.classList.toggle('current', a === thumb); });
    return true;
  }
  function current() { return document.querySelector('a.thumb.current') || document.querySelector('a.thumb'); }
  function stopMain() { if (stage.querySelector('iframe') && current()) show(current().dataset.id, false); }

  // Shorts play inside their own card, one at a time.
  function stopShorts(except) {
    document.querySelectorAll('.shorts li.playing').forEach(function (card) {
      if (card === except) return;
      clearPlayer();
      var box = card.querySelector('.frame');
      if (box.warm && box.warm.ready) pause(box.warm.player);
      else discard(box);
      card.classList.remove('playing');
    });
  }
  function playShort(card) {
    stopShorts();
    stopMain();
    var box = card.querySelector('.frame');
    if (box.warm && box.warm.ready) {
      active = box.warm.player;
      box.warm.player.playVideo();
    } else {
      // The player is not ready: load it again, starting by itself.
      discard(box);
      var f = frame(card.dataset.id, card.querySelector('h3').textContent, true);
      box.prepend(f);
      startPlayer(f);
    }
    card.classList.add('playing');
    scrollTo(card, 'nearest');
  }

  // A Short's title opens its player and leaves the play tap to the visitor, so it counts.
  function openShort(card) {
    var box = card.querySelector('.frame');
    if (!box.warm || !box.warm.ready) return playShort(card);
    if (!card.classList.contains('playing')) {
      stopShorts();
      stopMain();
      card.classList.add('playing');
      active = box.warm.player;
    }
    scrollTo(card, 'nearest');
  }

  // Full videos get a #watch-<id> link, so the browser's Back button returns to the card.
  function setBack(from) {
    source = from;
    back.hidden = !from;
    if (from) back.textContent = from.closest('.shorts') ? '← Back to the Short' : '← Back to the video list';
  }
  function open(id, from) {
    var hash = '#watch-' + id;
    if (location.hash.indexOf('#watch-') === 0) {
      history.replaceState(history.state, '', hash);
    } else {
      history.scrollRestoration = 'manual';
      history.pushState({ watch: true }, '', hash);
    }
    stopShorts();
    setBack(from);
    // With the player ready, show the picture and leave the play tap to the visitor, so it counts.
    var playing = stage.warm && stage.warm.ready && stage.warm.id === id && stage.warm.player.getPlayerState() === 1;
    if (!playing) show(id, !(stage.warm && stage.warm.ready));
    scrollTo(player, 'start');
  }
  function returnToSource() {
    var from = source;
    stopMain();
    setBack(null);
    if (!from) return;
    scrollTo(from, 'center');
    var target = from.matches('a') ? from : from.querySelector('a.btn');
    target.focus({ preventScroll: true });
  }
  function fromAddress() {
    var match = /^#watch-([\w-]+)$/.exec(location.hash);
    // Arriving by link or Back/Forward only selects the video; pressing play loads it.
    if (match) { if (show(match[1], false)) scrollTo(player, 'start'); }
    else returnToSource();
  }

  document.addEventListener('click', function (event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    var el = event.target.closest('a, button');
    if (!el) return;
    if (el.matches('a.full')) track('full-button-' + el.dataset.id, 'Pressed Full on: ' + el.closest('li').querySelector('h3').textContent);
    if (el.matches('a.thumb')) { event.preventDefault(); open(el.dataset.id, el); }
    else if (el.matches('a.full')) { event.preventDefault(); open(el.dataset.id, el.closest('li')); }
    else if (el.matches('a.short')) { event.preventDefault(); playShort(el.closest('li')); }
    // detail is 0 for the keyboard, which cannot tap inside the player.
    else if (el.matches('a.title')) { event.preventDefault(); if (event.detail) openShort(el.closest('li')); else playShort(el.closest('li')); }
    else if (el.matches('a.poster')) { event.preventDefault(); stopShorts(); show(current().dataset.id, true); }
    else if (el === back) {
      if (history.state && history.state.watch) history.back();
      else { history.replaceState(null, '', location.pathname); returnToSource(); }
    }
  });
  // Space still pauses and resumes after a click elsewhere on the page, while the player is in view.
  document.addEventListener('keydown', function (event) {
    if (event.code !== 'Space' || document.activeElement !== document.body || !active) return;
    var box = active.getIframe().getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= innerHeight) return;
    event.preventDefault();
    if (active.getPlayerState() === 1) active.pauseVideo(); else active.playVideo();
  });
  window.addEventListener('popstate', fromAddress);
  // The list is drawn after it has loaded.
  document.addEventListener('videos', function () {
    var first = document.querySelector('a.thumb');
    if (first) show(first.dataset.id, false);
    if (location.hash) fromAddress();
    near.observe(stage);
    document.querySelectorAll('.shorts .frame').forEach(function (box) { near.observe(box); });
  });
})();
