import pool from '../config/db.js';

export const healthCheck = async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');

    res.json({
      status: 'ok',
      message: 'Server is running and connected to Supabase PostgreSQL',
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error('Database health check failed:', error);

    res.status(500).json({
      status: 'error',
      message: 'Server is running, but database connection failed',
      error: error.message,
    });
  }
};
