const { GoogleSpreadsheet } = require('google-spreadsheet');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { memberId } = JSON.parse(event.body);

    const doc = new GoogleSpreadsheet('11mFqSUmQZspitIspcITT2wL2lMJebBhEU205_HDMk78');
    await doc.useServiceAccountAuth({
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
    
    await doc.loadInfo();
    
    // Get member info
    const membersSheet = doc.sheetsByTitle['Members'];
    const memberRows = await membersSheet.getRows();
    const member = memberRows.find(row => row.MemberID === memberId);

    if (!member) {
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'Member not found' })
      };
    }

    // Get transactions
    const transactionsSheet = doc.sheetsByTitle['Transactions'];
    const transactionRows = await transactionsSheet.getRows();
    const transactions = transactionRows
      .filter(row => row.MemberID === memberId)
      .map(row => ({
        id: row.TransactionID,
        date: row.DateSubmitted,
        type: row.Type,
        amount: parseFloat(row.Amount) || 0,
        status: row.Status,
        dateVerified: row.DateVerified || null
      }));

    // Calculate statistics
    const verifiedDeposits = transactions.filter(t => t.type === 'Deposit' && t.status === 'Verified');
    const totalContributions = verifiedDeposits.reduce((sum, t) => sum + t.amount, 0);
    const maxLoan = totalContributions * 2;

    return {
      statusCode: 200,
      body: JSON.stringify({
        member: {
          memberId: member.MemberID,
          fullName: member.FullName,
          email: member.Email,
          dateJoined: member.DateJoined,
          totalContributions: totalContributions,
          creditScore: parseInt(member.CreditScore) || 50,
          activeLoan: member.ActiveLoan === 'Yes',
          maxLoanEligible: maxLoan
        },
        transactions: transactions
      })
    };

  } catch (error) {
    console.error('Get data error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};