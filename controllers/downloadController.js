const s3 = require('../config/s3');

exports.getDownloadUrl = async (req, res) => {
  const { buyer_id, product_id, seller_id, file_name } = req.body;
  const Key = `seller_${seller_id}/product_${product_id}/${file_name}`;

  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key,
    Expires: 600,
  };

  try {
    const downloadUrl = await s3.getSignedUrlPromise('getObject', params);
    res.status(200).json({ download_url: downloadUrl, expires_in: 600 });
  } catch (err) {
    res.status(500).json({ error: 'Error generating download URL' });
  }
};