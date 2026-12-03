import { fixture } from "../src/fixture.js";
export async function seed(c) {
  const s = fixture();
  for (const r of s.branches)
    await c.execute("INSERT INTO branches VALUES(:id,:code,:name)", r);
  for (const r of s.customers)
    await c.execute(
      "INSERT INTO customers(customer_id,cif_no,full_name,email,phone,segment,branch_id,created_at) VALUES(:id,:cifNo,:fullName,:email,:phone,:segment,:branchId,TO_TIMESTAMP_TZ(:createdAt,'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'))",
      r,
    );
  for (const r of s.accounts)
    await c.execute(
      "INSERT INTO accounts(account_id,customer_id,account_no,branch_id,balance,status) VALUES(:id,:customerId,:accountNo,:branchId,TO_NUMBER(:balance,'9999999999990D00','NLS_NUMERIC_CHARACTERS=''.,'''),:status)",
      r,
    );
  for (const r of s.transactions)
    await c.execute(
      "INSERT INTO transactions(txn_id,account_id,txn_type,category,amount,txn_at,description,ref_no) VALUES(:id,:accountId,:txnType,:category,TO_NUMBER(:amount,'9999999999990D00','NLS_NUMERIC_CHARACTERS=''.,'''),TO_TIMESTAMP_TZ(:txnAt,'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'),:description,:refNo)",
      r,
    );
}
