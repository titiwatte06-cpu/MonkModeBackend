import pool from '../config/db.js';
import { calculateStreak } from '../services/streak.service.js';
import {
  isValidIntegerId,
  validateActivityCategory,
  validateActivityName,
  validateLogDate,
} from '../utils/validation.js';

const toDateKey = (value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
};

const sendValidationError = (res, message) => {
  return res.status(400).json({
    status: 'error',
    message,
  });
};

const getRequestLogDate = (req) => {
  return req.body.log_date || req.body.logDate || req.query.date;
};

const validateActivityIdParam = (req, res) => {
  const { id } = req.params;

  if (!isValidIntegerId(id)) {
    sendValidationError(res, 'Activity id must be a valid integer');
    return null;
  }

  return Number(id);
};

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

export const getActivities = async (req, res) => {
  try {
    const [activitiesResult, logsResult] = await Promise.all([
      pool.query(
        'SELECT id, name, category, created_at FROM activities ORDER BY created_at DESC'
      ),
      pool.query('SELECT activity_id, log_date FROM activity_logs'),
    ]);

    const activities = activitiesResult.rows.map((activity) => ({
      ...activity,
      streak: calculateStreak(activity.id, logsResult.rows),
    }));

    res.json({
      status: 'ok',
      data: activities,
    });
  } catch (error) {
    console.error('Failed to fetch activities:', error);

    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch activities',
      error: error.message,
    });
  }
};

export const getActivityById = async (req, res) => {
  try {
    const id = validateActivityIdParam(req, res);

    if (id === null) {
      return null;
    }

    const [activityResult, logsResult] = await Promise.all([
      pool.query(
        'SELECT id, name, category, created_at FROM activities WHERE id = $1',
        [id]
      ),
      pool.query('SELECT activity_id, log_date FROM activity_logs'),
    ]);

    if (activityResult.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Activity not found',
      });
    }

    const activity = activityResult.rows[0];

    return res.json({
      status: 'ok',
      data: {
        ...activity,
        streak: calculateStreak(activity.id, logsResult.rows),
      },
    });
  } catch (error) {
    console.error('Failed to fetch activity:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch activity',
      error: error.message,
    });
  }
};

export const createActivity = async (req, res) => {
  try {
    const { name, category = 'other' } = req.body;
    const nameError = validateActivityName(name);
    const categoryError = validateActivityCategory(category);

    if (nameError || categoryError) {
      return sendValidationError(res, nameError || categoryError);
    }

    const result = await pool.query(
      `INSERT INTO activities (name, category)
       VALUES ($1, $2)
       RETURNING id, name, category, created_at`,
      [name.trim(), category]
    );

    return res.status(201).json({
      status: 'ok',
      data: {
        ...result.rows[0],
        streak: 0,
      },
    });
  } catch (error) {
    console.error('Failed to create activity:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to create activity',
      error: error.message,
    });
  }
};

export const updateActivity = async (req, res) => {
  try {
    const id = validateActivityIdParam(req, res);

    if (id === null) {
      return null;
    }

    const { name, category } = req.body;

    if (name === undefined && category === undefined) {
      return sendValidationError(
        res,
        'At least one of name or category is required'
      );
    }

    const nameError = validateActivityName(name, { required: false });
    const categoryError = validateActivityCategory(category, {
      required: false,
    });

    if (nameError || categoryError) {
      return sendValidationError(res, nameError || categoryError);
    }

    const result = await pool.query(
      `UPDATE activities
       SET
         name = COALESCE($1, name),
         category = COALESCE($2, category)
       WHERE id = $3
       RETURNING id, name, category, created_at`,
      [name === undefined ? null : name.trim(), category ?? null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Activity not found',
      });
    }

    return res.json({
      status: 'ok',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Failed to update activity:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to update activity',
      error: error.message,
    });
  }
};

export const deleteActivity = async (req, res) => {
  const id = validateActivityIdParam(req, res);

  if (id === null) {
    return null;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM activity_logs WHERE activity_id = $1', [id]);

    const result = await client.query(
      'DELETE FROM activities WHERE id = $1 RETURNING id, name, category, created_at',
      [id]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        status: 'error',
        message: 'Activity not found',
      });
    }

    await client.query('COMMIT');

    return res.json({
      status: 'ok',
      data: result.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Failed to delete activity:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete activity',
      error: error.message,
    });
  } finally {
    client.release();
  }
};

export const logActivityCheckIn = async (req, res) => {
  try {
    const id = validateActivityIdParam(req, res);

    if (id === null) {
      return null;
    }

    const logDate = getRequestLogDate(req);
    const logDateError = validateLogDate(logDate);

    if (logDateError) {
      return sendValidationError(res, logDateError);
    }

    const activityResult = await pool.query(
      'SELECT id FROM activities WHERE id = $1',
      [id]
    );

    if (activityResult.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Activity not found',
      });
    }

    const result = await pool.query(
      `INSERT INTO activity_logs (activity_id, log_date)
       VALUES ($1, $2)
       ON CONFLICT (activity_id, log_date) DO NOTHING
       RETURNING id, activity_id, log_date, created_at`,
      [id, logDate]
    );

    if (result.rowCount === 0) {
      const existingLog = await pool.query(
        `SELECT id, activity_id, log_date, created_at
         FROM activity_logs
         WHERE activity_id = $1 AND log_date = $2`,
        [id, logDate]
      );

      return res.json({
        status: 'ok',
        message: 'Activity was already checked in for this date',
        data: existingLog.rows[0],
      });
    }

    return res.status(201).json({
      status: 'ok',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Failed to log activity check-in:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to log activity check-in',
      error: error.message,
    });
  }
};

export const removeActivityCheckIn = async (req, res) => {
  try {
    const id = validateActivityIdParam(req, res);

    if (id === null) {
      return null;
    }

    const logDate = getRequestLogDate(req);
    const logDateError = validateLogDate(logDate);

    if (logDateError) {
      return sendValidationError(res, logDateError);
    }

    const result = await pool.query(
      `DELETE FROM activity_logs
       WHERE activity_id = $1 AND log_date = $2
       RETURNING id, activity_id, log_date, created_at`,
      [id, logDate]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Check-in log not found',
      });
    }

    return res.json({
      status: 'ok',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Failed to remove activity check-in:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to remove activity check-in',
      error: error.message,
    });
  }
};

export const getActivityHistory = async (req, res) => {
  try {
    const { date } = req.query;
    const dateError = validateLogDate(date);

    if (dateError) {
      return sendValidationError(res, dateError.replace('log_date', 'date'));
    }

    const result = await pool.query(
      `SELECT
         a.id,
         a.name,
         a.category,
         a.created_at,
         l.id AS log_id,
         l.log_date
       FROM activities a
       LEFT JOIN activity_logs l
         ON l.activity_id = a.id
        AND l.log_date = $1
       ORDER BY a.created_at DESC`,
      [date]
    );

    const activities = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      created_at: row.created_at,
      checkedIn: Boolean(row.log_id),
      log: row.log_id
        ? {
            id: row.log_id,
            activity_id: row.id,
            log_date: toDateKey(row.log_date),
          }
        : null,
    }));

    return res.json({
      status: 'ok',
      date,
      data: activities,
    });
  } catch (error) {
    console.error('Failed to fetch activity history:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch activity history',
      error: error.message,
    });
  }
};
