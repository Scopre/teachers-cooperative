const { GoogleSpreadsheet } = require('google-spreadsheet');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { action, adminPassword } = JSON.parse(event.body);

    // Simple admin authentication (replace with better auth in production)
    if (adminPassword !== 'admin123!@#') {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized' })
      };
    }

    const doc = new GoogleSpreadsheet('11mFqSUmQZspitIspcITT2wL2lMJebBhEU205_HDMk78');
    await doc.useServiceAccountAuth({
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
    
    await doc.loadInfo();
    const transactionsSheet = doc.sheetsByTitle['Transactions'];
    const membersSheet = doc.sheetsByTitle['Members'];

    if (action === 'getPending') {
      // Get all pending transactions
      const rows = await transactionsSheet.getRows();
      const pending = rows
        .filter(row => row.Status === 'Pending')
        .map(row => ({
          id: row.TransactionID,
          memberId: row.MemberID,
          dateSubmitted: row.DateSubmitted,
          type: row.Type,
          amount: parseFloat(row.Amount) || 0,
          notes: row.Notes,
          rowIndex: row._rowNumber
        }));

      return {
        statusCode: 200,
        body: JSON.stringify({ transactions: pending })
      };
    }

    if (action === 'verify' || action === 'reject') {
      const { transactionId } = JSON.parse(event.body);
      const rows = await transactionsSheet.getRows();
      const transaction = rows.find(row => row.TransactionID === transactionId);

      if (!transaction) {
        return {
          statusCode: 404,
          body: JSON.stringify({ error: 'Transaction not found' })
        };
      }

      const dateVerified = new Date().toISOString().split('T')[0];
      transaction.Status = action === 'verify' ? 'Verified' : 'Rejected';
      transaction.DateVerified = dateVerified;
      transaction.VerifiedBy = 'Admin';
      await transaction.save();

      // If verified, update member's total contributions
      if (action === 'verify' && transaction.Type === 'Deposit') {
        const memberRows = await membersSheet.getRows();
        const member = memberRows.find(row => row.MemberID === transaction.MemberID);
        if (member) {
          const currentTotal = parseFloat(member.TotalContributions) || 0;
          const depositAmount = parseFloat(transaction.Amount) || 0;
          member.TotalContributions = (currentTotal + depositAmount).toString();