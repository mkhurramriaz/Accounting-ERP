const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const authUser = async (req, res, { user, databasePassword, password, UserPasswordModel }) => {
  if (!databasePassword) {
    return res.status(403).json({ success: false, result: null, message: 'Invalid credentials.' });
  }
  const isMatch = await bcrypt.compare(databasePassword.salt + password, databasePassword.password);

  if (!isMatch)
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid credentials.',
    });

  if (isMatch === true) {
    const token = jwt.sign(
      {
        id: user._id,
      },
      process.env.JWT_SECRET,
      { expiresIn: req.body.remember ? 365 * 24 + 'h' : '24h' }
    );

    // Filter out expired tokens and limit to max 10 sessions
    let filteredSessions = (databasePassword.loggedSessions || []).filter((t) => {
      try {
        const decoded = jwt.decode(t);
        if (!decoded || !decoded.exp) return false;
        return decoded.exp * 1000 > Date.now();
      } catch (e) {
        return false;
      }
    });

    // Keep only the last 9 sessions to make room for the new one
    if (filteredSessions.length >= 10) {
      filteredSessions = filteredSessions.slice(-9);
    }

    await UserPasswordModel.findOneAndUpdate(
      { user: user._id },
      { $set: { loggedSessions: [...filteredSessions, token] } },
      {
        new: true,
      }
    ).exec();

    // .cookie(`token_${user.cloud}`, token, {
    //     maxAge: req.body.remember ? 365 * 24 * 60 * 60 * 1000 : null,
    //     sameSite: 'None',
    //     httpOnly: true,
    //     secure: true,
    //     domain: req.hostname,
    //     path: '/',
    //     Partitioned: true,
    //   })
    res.status(200).json({
      success: true,
      result: {
        _id: user._id,
        name: user.name,
        surname: user.surname,
        role: user.role,
        email: user.email,
        photo: user.photo,
        mustChangePassword: Boolean(user.mustChangePassword),
        token: token,
        maxAge: req.body.remember ? 365 : null,
      },
      message: 'Successfully login user',
    });
  } else {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid credentials.',
    });
  }
};

module.exports = authUser;
