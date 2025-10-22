const { GoogleSpreadsheet } = require('google-spreadsheet');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { email, password } = JSON.parse(event.body);

    const doc = new GoogleSpreadsheet('11mFqSUmQZspitIspcITT2wL2lMJebBhEU205_HDMk78');
    await doc.useServiceAccountAuth({
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
    
    await doc.loadInfo();
    const membersSheet = doc.sheetsByTitle['Members'];
    const rows = await membersSheet.getRows();

    // Find member by email
    const member = rows.find(row => row.Email === email);

    if (!member) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Invalid email or password' })
      };
    }

    // Check password (in production, compare hashed passwords)
    if (member.Password !== password) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Invalid email or password' })
      };
    }

    // Check if account is active
    if (member.Status !== 'Active') {
      return {
        statusCode: 403,
        body: JSON.stringify({ error: 'Account is not active' })
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        member: {
          memberId: member.MemberID,
          fullName: member.FullName,
          email: member.Email,
          phone: member.Phone
        }
      })
    };

  } catch (error) {
    console.error('Login error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};