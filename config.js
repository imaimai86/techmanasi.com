// Settings for the video list. Videos are added in the Google Sheet, not here.
window.SITE = {
  // Every list a browser saved before this moment is thrown away on its next visit.
  // To force everyone to reload the sheet, set it to the current date and time and push.
  // (Browsers pick up this file within about 10 minutes.)
  expireCacheBefore: '2027-01-01T13:11:58+04:00',

  // How long a saved list is used before the sheet is read again.
  cacheDays: 30,

  // "Anyone with the link: Viewer" must be turned on for this sheet.
  sheetId: '12I_531uH47F7QS-gkWoSM7U3BbgMuuy9dQlbA2DPnJ4',

  // Videos whose thumbnail is stored in thumbs/. Others are loaded from YouTube.
  localThumbs: ['EdH5euOY5A0', '87r1SIGcSVI', 'b-BUbsajJzg', 'wD1HsTPq2TY', 'EnI8vctK0xc'],

  // Shown only if the sheet cannot be read and nothing is saved yet. Same columns as the sheet.
  fallback: [
    ['long', 'EdH5euOY5A0', 'Node.js Event Loop Explained From Zero (3D)', '8 min', ''],
    ['short', '87r1SIGcSVI', 'Your encryption has an expiry date', '', ''],
    ['short', 'b-BUbsajJzg', 'Your agent made the test pass. How?', '', ''],
    ['short', 'wD1HsTPq2TY', 'Two model shutdown dates to check now', '', ''],
    ['short', 'EnI8vctK0xc', 'The MCP tool that handed over a shell', '', '']
  ]
};
