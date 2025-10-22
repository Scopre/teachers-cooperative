const { GoogleSpreadsheet } = require('google-spreadsheet');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { memberId, amount, notes } = JSON.parse(event.body);

    if (!memberId || !amount || amount <= 0) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid deposit information' })
      };
    }

    const doc = new GoogleSpreadsheet('11mFqSUmQZspitIspcITT2wL2lMJebBhEU205_HDMk78');
    await doc.useServiceAccountAuth({
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
    
    await doc.loadInfo();
    const transactionsSheet = doc.sheetsByTitle['Transactions'];
    
    // Get all transactions to generate ID
    const rows = await transactionsSheet.getRows();
    const transactionId = `TXN${String(rows.length + 1).padStart(5, '0')}`;
    const dateSubmitted = new Date().toISOString().split('T')[0];

    // Add transaction
    await transactionsSheet.addRow({
      TransactionID: transactionId,
      MemberID: memberId,
      DateSubmitted: dateSubmitted,
      DateVerified: '',
      Type: 'Deposit',
      Amount: amount.toString(),
      Status: 'Pending',
      VerifiedBy: '',
      Notes: notes || ''
    });

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        transactionId: transactionId,
        message: 'Deposit submitted for verification'
      })
    };

  } catch (error) {
    console.error('Submit deposit error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};