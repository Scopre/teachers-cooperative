const { GoogleSpreadsheet } = require('google-spreadsheet');

exports.handler = async (event) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { fullName, email, phone, whatsapp, password } = JSON.parse(event.body);

    // Validate required fields
    if (!fullName || !email || !phone || !whatsapp || !password) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'All fields are required' })
      };
    }

    // Connect to Google Sheet
    const doc = new GoogleSpreadsheet('11mFqSUmQZspitIspcITT2wL2lMJebBhEU205_HDMk78');
    await doc.useServiceAccountAuth({
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
    
    await doc.loadInfo();
    const membersSheet = doc.sheetsByTitle['Members'];
    
    // Get all rows to check for duplicates and generate member ID
    const rows = await membersSheet.getRows();
    
    // Check if email already exists
    const existingEmail = rows.find(row => row.Email === email);
    if (existingEmail) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Email already registered' })
      };
    }

    // Generate Member ID (TCH001, TCH002, etc.)
    const memberCount = rows.length;
    const memberId = `TCH${String(memberCount + 1).padStart(3, '0')}`;

    // Get current date
    const dateJoined = new Date().toISOString().split('T')[0];

    // Add new member
    await membersSheet.addRow({
      MemberID: memberId,
      FullName: fullName,
      Email: email,
      Phone: phone,
      WhatsApp: whatsapp,
      DateJoined: dateJoined,
      TotalContributions: '0',
      ActiveLoan: 'No',
      CreditScore: '50',
      Status: 'Active',
      Password: password // In production, hash this!
    });

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        memberId: memberId,
        message: 'Registration successful'
      })
    };

  } catch (error) {
    console.error('Registration error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};