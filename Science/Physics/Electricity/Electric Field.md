The term "electric field" refers to a measurable force exerted by charged particles or bodies onto other charged particles or bodies which extends through space. This electric force or [[Coulomb's Law|Coulomb force]] acts at a distance, so we conceive of a "field" through which this force acts. Mathematically we represent the electric force as a [[Manuscript/Knowledge/Math/Algebra/Linear Algebra/Vectors|vector]] quantity, and the electric field as a [[Vector Fields|vector field]].

# Definition
All charges exert forces on other charges. If we consider a singular particle with charge $Q$, then if another charge $q$ were brought near to it, the particle $Q$ would exert a force $\vec{F}_{Qq}$ onto $q$, and likewise $q$ would exert a force $\vec{F}_{qQ}$ onto $Q$. If we consider $q$ to be much smaller than $Q$, then we can expect $\vec{F}_{qQ}$ to be much smaller than $\vec{F}_{Qq}$. If $q$ is infinitely small compared to $Q$, then we can assume $\vec{F}_{qQ}$ to be likewise infinitely small, and thus we can ignore it. So if we consider an infinitely small "test charge" held in space near to $Q$, then the only force we have to consider is the force exerted by $Q$ onto the test charge $q$, being $\vec{F}_{Qq}$.

In this scenario, the force $\vec{F}$ exerted by a charge $Q$ on a test point $q$ creates an electric field defined as,
$$
\vec{E}=\frac{\vec{F}}{q}
$$
Perhaps more formally, the electric field is defined as the amount of force experienced by an infinitely small test charge in the vicinity of $Q$ as follows,
$$
\vec{E}=\lim_{q \to 0}\frac{\vec{F}}{q}
$$
# Derivation
We derive the above formula by considering the same scenario as above: a large charged particle with charge $Q$ near to a particle with a weaker charge $q$, separated by a distance $r$. The Coulomb force between the two particles is given as,
$$
\vec{F}_e=\kappa\>\frac{q\>Q}{\vec{r}^2}
$$
where the force is measured in units of Newtons $N$. If we wanted to get a quantity describing the force experienced per unit of test charge near to $Q$, we would divide that equation by $q$, resulting in the following,
$$
\frac{\vec{F}_e}{q}=\kappa\>\frac{Q}{\vec{r}^2}=\vec{E}
$$
We define this new quantity as the electric field strength $\vec{E}$, measured in units of Newtons per Coulomb, $\frac{N}{C}$, or equivalently as [[Voltage|volts]] per meter, $\frac{V}{m}$.
