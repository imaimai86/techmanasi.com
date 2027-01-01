// Nothing is loaded from YouTube until a visitor presses play.
(function () {
  var stage = document.getElementById('stage');
  var now = document.getElementById('now');
  var player = document.getElementById('player');
  var back = document.getElementById('back');
  var source = null; // the card to return to
  var active = null; // the YT.Player of the video on the page, once the API has it
  var api = null;

  // YouTube's player API, fetched the first time something is played.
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

  function frame(id, title) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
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
    if (play) {
      var f = frame(id, title);
      stage.replaceChildren(f);
      startPlayer(f);
    } else {
      var poster = document.createElement('a');
      poster.className = 'poster';
      poster.href = 'https://youtube.com/watch?v=' + id;
      poster.setAttribute('aria-label', 'Play: ' + title);
      poster.append(thumb.querySelector('img').cloneNode(), thumb.querySelector('.badge').cloneNode(true));
      stage.replaceChildren(poster);
    }
    now.textContent = title;
    document.querySelectorAll('a.thumb').forEach(function (a) { a.classList.toggle('current', a === thumb); });
    return true;
  }
  function current() { return document.querySelector('a.thumb.current') || document.querySelector('a.thumb'); }
  function stopMain() { if (stage.querySelector('iframe') && current()) show(current().dataset.id, false); }

  // Shorts play inside their own card, one at a time.
  function stopShorts() {
    document.querySelectorAll('.shorts li.playing').forEach(function (card) {
      clearPlayer();
      card.querySelector('iframe').remove();
      card.classList.remove('playing');
    });
  }
  function playShort(card) {
    stopShorts();
    stopMain();
    var f = frame(card.dataset.id, card.querySelector('h3').textContent);
    card.querySelector('.frame').prepend(f);
    startPlayer(f);
    card.classList.add('playing');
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
    show(id, true);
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
    if (el.matches('a.thumb')) { event.preventDefault(); open(el.dataset.id, el); }
    else if (el.matches('a.full')) { event.preventDefault(); open(el.dataset.id, el.closest('li')); }
    else if (el.matches('a.short')) { event.preventDefault(); playShort(el.closest('li')); }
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
  });
})();
