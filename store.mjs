const decode = (row) => row && { ...JSON.parse(row.state), revision: row.revision };

export function createStore({ first, change }) {
  return {
    async find(token) {
      return decode(
        await first(
          'SELECT state, revision FROM parc_couples INNER JOIN parc_connections ON parc_connections.couple_id = parc_couples.id WHERE token = ?',
          token,
        ),
      );
    },
    async invite(code) {
      return decode(
        await first(
          'SELECT state, revision FROM parc_couples WHERE invite = ? AND expires > ? AND member_two IS NULL',
          code,
          Date.now(),
        ),
      );
    },
    async preferences(token) {
      const row = await first('SELECT state FROM device_preferences WHERE token = ?', token);
      return row ? JSON.parse(row.state) : { profile: null, watched: [] };
    },
    async create(couple) {
      await change(
        'INSERT INTO parc_couples (id,state,invite,expires,member_one,member_two) VALUES (?,?,?,?,?,?)',
        couple.id,
        JSON.stringify(couple),
        couple.code,
        couple.expires,
        couple.members[0],
        couple.members[1] ?? null,
      );
    },
    async update(couple) {
      const { revision, ...state } = couple;
      return Boolean(
        await change(
          'UPDATE parc_couples SET state=?, invite=?, expires=?, member_two=?, revision=revision+1 WHERE id=? AND revision=?',
          JSON.stringify(state),
          state.code,
          state.expires,
          state.members[1] ?? null,
          state.id,
          revision,
        ),
      );
    },
    async disconnect(couple) {
      return Boolean(
        await change(
          'DELETE FROM parc_couples WHERE id=? AND revision=?',
          couple.id,
          couple.revision,
        ),
      );
    },
  };
}
