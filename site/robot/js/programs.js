/* Takımlar ve rakip takımların (bot) Arduino programları.
   Botlar da öğrencinin kodu gibi aynı derleyici + simülasyondan geçer. */
(function () {
  const RR = (window.RR = window.RR || {});

  RR.TEAMS = [ // yalnızca kullanıcının kendi arabası; sahte örnek takımlar kaldırıldı
    { id: 'A', name: 'Takım A', color: '#3b82f6', user: true, members: 'Sen' },
  ];

  // Öğrencinin başlangıç blokları (Blockly JSON serileştirme)
  const motor = (l, r, next) => ({ type: 'rr_motor', fields: { L: l, R: r }, ...(next ? { next: { block: next } } : {}) });
  const line = (side) => ({ type: 'rr_line', fields: { SIDE: side } });
  RR.DEFAULT_BLOCKS = {
    oda1: {
      blocks: { languageVersion: 0, blocks: [
        { type: 'rr_setup', x: 20, y: 16, inputs: { DO: { block: { type: 'rr_print', inputs: { V: { block: { type: 'rr_text', fields: { T: 'Takim A hazir!' } } } } } } } },
        { type: 'rr_loop', x: 20, y: 110, deletable: false, inputs: { DO: { block: {
          type: 'rr_ifelse',
          inputs: {
            COND: { block: line('Orta') },
            DO: { block: motor(140, 140) },
            ELSE: { block: {
              type: 'rr_ifelse',
              inputs: {
                COND: { block: line('Sol') },
                DO: { block: motor(0, 150) },
                ELSE: { block: motor(150, 0) },
              },
            } },
          },
        } } } },
      ] },
    },
    oda2: {
      blocks: { languageVersion: 0, blocks: [
        { type: 'rr_setup', x: 20, y: 16, inputs: { DO: { block: { type: 'rr_print', inputs: { V: { block: { type: 'rr_text', fields: { T: 'Engel parkuru!' } } } } } } } },
        { type: 'rr_loop', x: 20, y: 110, deletable: false, inputs: { DO: { block: {
          type: 'rr_ifelse',
          inputs: {
            COND: { block: { type: 'rr_compare', fields: { OP: '<' }, inputs: { A: { block: { type: 'rr_distance' } }, B: { block: { type: 'rr_number', fields: { N: 15 } } } } } },
            DO: { block: { type: 'rr_stop' } },
            ELSE: { block: {
              type: 'rr_ifelse',
              inputs: {
                COND: { block: line('Orta') },
                DO: { block: motor(140, 140) },
                ELSE: { block: {
                  type: 'rr_ifelse',
                  inputs: {
                    COND: { block: line('Sol') },
                    DO: { block: motor(0, 150) },
                    ELSE: { block: motor(150, 0) },
                  },
                } },
              },
            } },
          },
        } } } },
      ] },
    },
  };
  RR.DEFAULT_BLOCKS.oda3 = RR.DEFAULT_BLOCKS.oda1;
})();
