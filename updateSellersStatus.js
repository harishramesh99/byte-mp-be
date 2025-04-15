// updateSellersStatus.js
const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const User = require('./models/user'); // adjust this path as needed

(async () => {
  try {
    const result = await User.updateMany(
      { role: 'seller', status: { $exists: false } },
      { $set: { status: 'pending' } }
    );
    console.log(`Updated ${result.modifiedCount} users.`);
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
})();
