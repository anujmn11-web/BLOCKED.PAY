#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short,
    vec, Address, Env, String, Vec,
};

/// A single payment record stored in the contract.
#[contracttype]
#[derive(Clone, Debug)]
pub struct PaymentRecord {
    pub from:      Address,
    pub to:        Address,
    /// Amount in stroops (1 XLM = 10_000_000 stroops).
    pub amount:    i128,
    pub memo:      String,
    /// Unix timestamp in seconds, supplied by the caller.
    pub timestamp: u64,
}

/// Storage key for the payments list.
const PAYMENTS_KEY: &str = "payments";

#[contract]
pub struct PaymentTracker;

#[contractimpl]
impl PaymentTracker {
    /// Record a new payment.
    ///
    /// * `from`   – sender address (must authorise this call)
    /// * `to`     – recipient address
    /// * `amount` – amount in stroops
    /// * `memo`   – free-text memo (max 28 bytes recommended; enforced off-chain)
    ///
    /// The function:
    /// 1. Requires `from` to have signed the invocation.
    /// 2. Appends the record to persistent storage.
    /// 3. Emits a `payment_recorded` contract event so frontends can poll
    ///    `getEvents` instead of re-reading full state every tick.
    pub fn record_payment(
        env:    Env,
        from:   Address,
        to:     Address,
        amount: i128,
        memo:   String,
    ) {
        // Require the sender to authorise — nobody can record a payment on
        // behalf of an address they don't control.
        from.require_auth();

        let timestamp = env.ledger().timestamp();

        let record = PaymentRecord {
            from:      from.clone(),
            to:        to.clone(),
            amount,
            memo:      memo.clone(),
            timestamp,
        };

        // Read → append → write pattern for persistent storage.
        let mut payments: Vec<PaymentRecord> = env
            .storage()
            .persistent()
            .get(&symbol_short!("payments"))
            .unwrap_or_else(|| vec![&env]);

        payments.push_back(record.clone());

        env.storage()
            .persistent()
            .set(&symbol_short!("payments"), &payments);

        // Emit an event: topic = ["payment_recorded", from, to], data = record.
        env.events().publish(
            (symbol_short!("pay_rec"), from, to),
            record,
        );
    }

    /// Return all payment records stored in the contract.
    pub fn get_payments(env: Env) -> Vec<PaymentRecord> {
        env.storage()
            .persistent()
            .get(&symbol_short!("payments"))
            .unwrap_or_else(|| vec![&env])
    }

    /// Return only the records where `from` matches the given sender address.
    pub fn get_payments_by_sender(env: Env, sender: Address) -> Vec<PaymentRecord> {
        let all: Vec<PaymentRecord> = env
            .storage()
            .persistent()
            .get(&symbol_short!("payments"))
            .unwrap_or_else(|| vec![&env]);

        let mut filtered: Vec<PaymentRecord> = vec![&env];
        for record in all.iter() {
            if record.from == sender {
                filtered.push_back(record.clone());
            }
        }
        filtered
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env, String};

    #[test]
    fn test_record_and_read_payment() {
        let env = Env::default();
        // Mock all auth checks so we don't need a real signer in tests.
        env.mock_all_auths();

        let contract_id = env.register(PaymentTracker, ());
        let client = PaymentTrackerClient::new(&env, &contract_id);

        let from   = Address::generate(&env);
        let to     = Address::generate(&env);
        let amount = 10_000_000_i128; // 1 XLM in stroops
        let memo   = String::from_str(&env, "test payment");

        // Record the payment.
        client.record_payment(&from, &to, &amount, &memo);

        // get_payments must return exactly one record with correct fields.
        let all = client.get_payments();
        assert_eq!(all.len(), 1);

        let r = all.get(0).unwrap();
        assert_eq!(r.from,   from);
        assert_eq!(r.to,     to);
        assert_eq!(r.amount, amount);

        // get_payments_by_sender must return the same record for the sender.
        let by_sender = client.get_payments_by_sender(&from);
        assert_eq!(by_sender.len(), 1);
        assert_eq!(by_sender.get(0).unwrap().amount, amount);

        // get_payments_by_sender must return nothing for an unrelated address.
        let other = Address::generate(&env);
        let by_other = client.get_payments_by_sender(&other);
        assert_eq!(by_other.len(), 0);
    }
}
