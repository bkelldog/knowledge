Euclid's algorithm is a method for computing the greatest common divisor (GCD) of two numbers. It was developed by Euclid in his *Elements* around 300 BC, although the method is probably older.

# Derivation
### Division with Remainder
Suppose we have two positive integers, $a$ and $b$ where $a>b$. The greatest common divisor of $a$ and $b$ is denoted by $\gcd(a, b)$ and can be either some integer, or 1 if $a$ and $b$ are coprime. To discover this GCD, we'll want to use the method of division-with-remainder on $a$ and $b$ in the following way,
$$
a=q\cdot b+r
$$
where $q$ is some quotient and $r$ is the remainder, and where $0\leq r<d$. Unlike modern division where dividing two integers results in a fraction, here we use a remainder because we want all numbers involved to stay as whole integers.

The GCD is a number such that if we multiply it by some number $x$, the product will be $a$, and if we multiply it by some other number $y$, the product will be $b$. For the previous statement to be true, we must be able to divide $a$ by $x$ to get $\gcd(a, b)$ with no integer remainder; likewise we must be able to divide $b$ by $y$ to get $\gcd(a, b)$ with no integer remainder. If we perform this division and $r\neq0$, then we know that $b$ (the smaller integer) is not the GCD.

### GCD of the Remainder
However, one idea is key to computing the GCD in practice: if we attempt to find the GCD of $a$ and $b$ using the division formula above but end up with a remainder $r$, then there exists some GCD common to $b$ and to $r$, $\gcd(b, r)$, which is a divisor of $r$, $b$, **and** $a$.

The truth of this statement will be laid out here. First we rearrange the division-with-remainder equation to isolate $r$,
$$
a=q\cdot b+r \\
\to r=a-q\cdot b
$$
Then we recognize, as was stated above, that $a=x\cdot \gcd(a, b)$ and $b=y\cdot\gcd(a, b)$. We can factor these equations into the one above to arrive at,
$$
r=x\cdot\gcd(a, b)-q\cdot y\cdot\gcd(a, b) \\
\to r=\gcd(a, b) \cdot (x-q\cdot y)
$$
The remainder $r$ is equivalent to the GCD of $a$ and $b$ multiplied by this new term $x-q\cdot y$. We recognize that $x$, $q$, and $y$ are all integers, and that multiplying or subtracting two integers will result in another integer. Therefore $x-q\cdot y$ is a whole number. Therefore,
$$
\frac{r}{\gcd(a, b)}=x-q\cdot y
$$
meaning that since $x-q\cdot y$ is a whole number, and $\gcd(a, b)$ divides $r$ cleanly into a whole number, then $\gcd(a, b)$ is a factor of $r$. So we see that $a$, $b$, and $r$ all share a common divisor.

### Sharing a Set of Divisors
An aside — we must also show that this common divisor is the *greatest* common divisor of $a$, $b$, and $r$, show that $b$ and $r$ don't share some other larger divisor that isn't also shared by $a$. To do this, we must consider some larger GCD exclusive to $b$ and $r$, $\gcd(b, r)$. We know that there are some numbers, which we can call $m$ and $n$, such that $b=m\cdot\gcd(b, r)$ and $r=n\cdot\gcd(b, r)$. If this is true, and we know from earlier that $a=q\cdot b + r$, we can rewrite this as,
$$
a=q\cdot (m\cdot\gcd(b, r))+(n\cdot\gcd(b, r))
$$
If we then divide both sides by $\gcd(b, r)$, we arrive at,
$$
\frac{a}{\gcd(b, r)}=q\cdot m + n
$$
By the same logic we used earlier, we know that $\gcd(b, r)$ is a factor of $a$, meaning this GCD is shared between $a$, $b$, and $r$.

With this, we now know that to find the GCD of $a$ and $b$, it is sufficient to find the GCD between $a$ and $r$ or between $b$ and $r$. It is easier to find $\gcd(a, r)$ or $\gcd(b, r)$ simply because $a$ and $r$ or $b$ and $r$ are smaller together than $a$ and $b$ together.

We repeat this process until we get numbers small enough that the solution becomes trivial (that is to say, when the remainder becomes zero or the remaining factors are obvious).

---
## GCD by Sequence
To put it another way, we can construct a sequence of remainders, $r_0, r_1, r_2, ... r_{n-1}, r_n$, where $r_n=0$ and marks the termination of the sequence where we have found a factor with no remainder. Then $r_{n-1}=\gcd(a, b)$; we also set $r_0=a$ and $r_1=b$ so we can begin the sequence. With this approach, we compute every $k$-th remainder in the sequence as,
$$
r_{k-2}=q_k\cdot r_{k-1}+r_k \quad \to \quad r_k=r_{k-2}-q_k\cdot r_{k-1}
$$
with $r_{k-1}>r_k\geq0$.  Note that each term in this sequence gets smaller than the previous term, and the sequence terminates at 0. We can see that the first few terms are $a$ and $b$ and the rest can be computed from these,
$$
{a,\>b,\>(a-q_2\cdot b),\>(b-q_3(a-q_2\cdot b)),\> etc...}
$$
This can be computed numerically quite easily.

[Wikipedia](https://en.wikipedia.org/wiki/Euclidean_algorithm) presents a good animation showing this process.
>The initial rectangle has dimensions $a = 1071$ and $b = 462$. Squares of size 462×462 are placed within it leaving a 462×147 rectangle. This rectangle is tiled with 147×147 squares until a 21×147 rectangle is left, which in turn is tiled with 21×21 squares, leaving no uncovered area. The smallest square size, 21, is the GCD of 1071 and 462.

![](https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Euclidean_algorithm_1071_462.gif/330px-Euclidean_algorithm_1071_462.gif?utm_source=en.wikipedia.org&utm_campaign=index&utm_content=thumbnail)

## Representation in Code
This algorithm is quite simple to implement in code. We can use recursion to compress the many steps into a few or even one line of code. I will show here in Rust how to do it.

```rust
fn euclids_algorithm(a: u64, b: u64) -> u64 {
	// First, compute remainder
	let r = a % b;
	
	if r == 0 {
		// If remainder is zero, then we want to return r_{n-1},
		// which is b.
		return b;
	} else {
		// If remainder is not zero, rerun Euclid's algorithm on
		// b and r.
		return euclids_algorithm(b, r);
	}
}
```

I've written this so any programmer can see the logic, but we can also rewrite it in Rust's style as follows:

```rust
fn euclids_algorithm(a: u64, b: u64) -> u64 {
	let r = a % b;
	if r == 0 {
		b
	} else {
		euclids_algorithm(b, r)
	}
}
```

Now, we must handle the edge cases. First, what if $b = 0$? Then we must return $a$ since $\gcd(a, 0)=a$. Secondly, we can compress $r$ into an expression of $a\>\%\>b$. Thirdly, we should account for negative integers: the GCD of a pair of numbers where one is negative, is still a positive number; the GCD of a pair of negative numbers is *still* a positive number. We can accommodate negative numbers with the `i64` data type instead of the `u64` data type.

```rust
fn euclids_algorithm(a: u64, b: u64) -> u64 {
	// Edge case: if b == 0, return a.
	if b == 0{
		a
	}
	
	if a % b == 0 {
		b
	} else {
		euclids_algorithm(b, a % b)
	}
}

// A wrapper function to handle negative numbers.
// Our solution is to find the GCD of a and b as if
// they were positive.
fn euclids_algorithm(a: i64, b: i64) -> u64 {
	euclids_algorithm(a.unsigned_abs(), b.unsigned_abs())
}
```

Finally, we can compress Euclid's algorithm into a one-line if statement by recognizing that in the case where $r=0$, if we call `euclids_algorithm(b, r)`, with $b=\text{some number}$ and $r=0$, then our GCD will be equal to $b$. From the standpoint of the function, if the two numbers passed to it are some integer $a$ and some integer $b=0$, then the GCD is $a$.

```rust
fn euclids_algorithm(a: u64, b: u64) -> u64 {
	if b == 0 { a } else { euclids_algorithm(b, a % b) }
}

fn euclids_algorithm(a: i64, b: i64) -> u64 {
	euclids_algorithm(a.unsigned_abs(), b.unsigned_abs())
}
```

# Extended Euclidean Algorithm
The extended Euclidean algorithm is an extension of Euclid's algorithm which, in addition to finding the greatest common divisor, simultaneously computes the coefficients of [[Bézout's Identity]], which come in the form,
$$
ax+by=\gcd(a, b)
$$
This formula allows us to express the GCD of two numbers as a linear combination of those two numbers. For example, if $a=1398$ and $b=324$, then $\gcd(a, b)=6$, and we can say $1398x+324y=6$, or $1398\cdot(-19)+324\cdot(82)=6$. But let us generalize this formula so that it uses two coefficients to calculate, not the GCD, but any remainder in our sequence of remainders,
$$
a\cdot x_k+b\cdot y_k=r_k
$$
where, to reiterate, $a$ and $b$ are any two integers, $r_k$ is the $k$-th remainder in the sequence, and $x_k$ and $y_k$ are some coefficients relating $a$ and $b$ to $r_k$. Then Bézout's identity is the special case where $r_k=r_{n-1}=\gcd(a, b)$, and therefore $a\cdot x_{n-1}+b\cdot y_{n-1}=\gcd(a, b)$. Our original equation for computing the remainder, $a=q\cdot b+r$, also becomes the special case where $x_k=1$ and $y_k=-q$.

The extended Euclidean algorithm simply keeps track of these coefficients for each step as it computes the GCD. For each $r_k$, the coefficients can be found as,
$$
x_{k+1}=x_{k-1}-q_k\cdot x_k \\
y_{k+1}=y_{k-1}-q_k\cdot y_k
$$
with the true Bézout coefficients as,
$$
x_{n-1}=x_{n-3}-q_{n-2}\cdot x_{n-2} \\
y_{n-1}=y_{n-3}-q_{n-2}\cdot y_{n-2}
$$
for
$$
a\cdot x_{n-1}+b\cdot y_{n-1}=r_{n-1}=\gcd(a, b)
$$
