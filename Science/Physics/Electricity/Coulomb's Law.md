Coulomb's Law defines the magnitude and direction of the *Coulomb Force*, which is a force exerted by electrically charged particles or bodies **at rest** on other charged particles or bodies, with that force being either attractive between unlike charges or repulsive between like charges.
# Definition
If we have two charges, $q_1$ and $q_2$, then the Coulomb force exerted by $q_1$ onto $q_2$ is,
$$
\vec{F_e} = k\>\frac{q_{1} \> q_{2}}{|\vec{r}_{12}|^2}\hat{r}_{12}=\frac{1}{4\pi\epsilon}\> \frac{q_1\>q_2}{|\vec{r}_{12}|^2}\>\hat{r}_{12}
$$
For an explanation of each term here, see the derivation below.
# Derivation
Electric charge can be positive or negative with various magnitudes, and a charged particle exerts a force on another charged particle depending on the charge of each. The force between charges has the following properties:
1. Charges of the same polarity repel, those of different polarity attract.
2. The magnitude of the force is proportional to the product of the charge magnitudes, $q_1$ and $q_2$.
3. The magnitude of the force is inversely proportional to the square of the distance between the two charges, $r^2$.
4. The magnitude of the force is dependent on the medium in which the two charges are found. We can describe this medium's effect on the Coulomb force using its [[Manuscript/Knowledge/Science/Physics/Electromagnetism/Permittivity|permittivity]], $\epsilon$, and the force magnitude is inversely proportional to this value. In a vacuum the medium is the empty [[Electric Field|electric field]] and the permittivity of the field is the [vacuum permittivity](https://grokipedia.com/page/Vacuum_permittivity), $\epsilon=\epsilon_0$. Inside materials, the vacuum permittivity is multiplied by a relative permittivity $\epsilon = \epsilon_0 \cdot \epsilon_r$.

Thus,
$$
F_{e} \propto \frac{q_{1} \> q_{2}}{\epsilon\>r^2}
$$
Experimentally it is known that this equation requires a constant of proportionality, $k$, to become equal. So,
$$
F_{e} = k\>\frac{q_{1} \> q_{2}}{\>r^2}
$$
Note that since $\epsilon$ is a constant term, we draw $\epsilon$ into $k$, where $k=\frac{1}{4\pi\epsilon}$.

The above equation represents the magnitude only, and it is the kind taught to young students. If we want to fully describe the electric force between charges, we must also account for direction by making this a [[Manuscript/Knowledge/Math/Algebra/Linear Algebra/Vectors|vector]] quantity. We do this by adding a vector which sits at charge one and points directly away from $q_1$ towards $q_2$, which we will call $\vec{r}_{12}$. So finally,
$$
\vec{F}_{e} = k\>(q_{1} \> q_{2})\> (\frac{\hat{r}_{12}}{|\vec{r}_{12}|^2})=\frac{1}{4\pi\epsilon}\frac{q_1 \> q_2}{|\vec{r}_{12}|^2}\>\hat{r}_{12}
$$
where $|\vec{r}_{12}|$ is the distance between the two charges $q_{1}$ and $q_{2}$, and $\hat{r}_{12}$ is that unit vector originating at $q_{1}$ and pointing at $q_{2}$.

One can see that if the charges are the same polarity, both positive or both negative, then the force on each charge will point away from the other. Likewise, if the charges are opposite in polarity, one positive and one negative, then the force vectors will point inwards towards each other charge. Thus we have represented the repulsion and attraction of like and unlike charges.

## The Superposition Principle
Coulomb's Law is defined between two charges. In real situations, we more often consider interactions between several charges, where each charge exerts a force on every other charge at the same time. When considering these situations, we treat the force exerted on a charge by many other charges as the sum of the individual Coulomb forces exerted by each charge. For $n$ charges acting on a single charge $q_0$,
$$
\vec{F}_e=\sum_{i=1}^n\frac{1}{4\pi\epsilon}\frac{q_0\>q_i}{|\vec{r}_{i0}|^2}\hat{r}_{i0}
$$
### An Example
Suppose we have a uniformly charged rod that is $L$ meters long, and that it has a charge of $\lambda$ per meter, that is, every meter of rod has a charge of $\lambda$, and every half-meter carries a charge of $\frac{\lambda}{2}$, etc. Suppose we want to find the Coulomb force experienced by a test charge $q$ at some point $P$ somewhere in the vicinity of the rod.

The Coulomb force is defined only between point charges; for that reason we must use superposition and consider an infinitesimal point charge on the rod. If we consider an infinitesimal length of the rod, $\Delta x$, then it will contain an infinitesimal amount of charge, $\Delta q= \lambda \cdot \Delta x$. If we also define the direction between $\Delta x$ and $P$ as a vector $\vec{r}$, then we can write Coulomb's equation as,
$$
\Delta \vec{F}=\frac{1}{4\pi\epsilon}\frac{q\>\lambda\Delta x}{|\vec{r}|^2}\hat{r}
$$
Then every other infinitesimal length on the rod $\Delta x_i$ also exerts an infinitesimal Coulomb force on this test charge $q$,
$$
\Delta\vec{F}_i=\frac{1}{4\pi\epsilon}\frac{q\>\lambda\Delta x_i}{|\vec{r}_i|^2}\hat{r}_i
$$
The principle of superposition tells us,
$$
\vec{F}=\sum\Delta \vec{F}_i=\sum\frac{q\>\lambda}{4\pi\epsilon}\frac{\Delta x_i}{|\vec{r}_i|^2}\hat{r}_i
$$
And we can turn this into an integral by taking the limit of this sum as $\Delta x_i$ becomes infinitesimally small,
$$
\vec{F}=\int_0^L\frac{q\>\lambda}{4\pi\epsilon}\frac{dx}{|\vec{r}|^2}\hat{r}
$$
And we can separate out the constant values in this equation,
$$
\vec{F}=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L\frac{dx}{|\vec{r}|^2}\hat{r}
$$

> [!example]- Solving the integral
> It should be said that $\hat{r}$ will differ for each $\Delta x$ depending on where $P$ is located relative to the rod. If this point $P$ lies at $(x_P, y_P)$, and if the rod stretches from $(0, 0)$ to $(L, 0)$, then,
> $$
> \vec{r}=\langle x_P-x, y_P\rangle
> $$
> at all points, where $x$ is the point along the x-axis which lies at the center of $\Delta x$. The unit vector is then derived by,
> $$
> \hat{r}=\frac{\vec{r}}{|\vec{r}|}
> $$
> and if we substitute this equation into our integral, we can simplify significantly, as follows,
> $$
> |\vec{r}|=\sqrt{(x_P-x)^2+y_P^2} \\ \\
> |\vec{r}|^2=(x_P-x)^2+y_P^2 \\ \\
> |\vec{r}|^3=((x_P-x)^2+y_P^2)^{\frac{3}{2}} \\ \\
> \frac{\hat{r}}{|\vec{r}|^2}=\frac{1}{|\vec{r}|^2}\cdot\frac{\vec{r}}{|\vec{r}|}=\frac{\vec{r}}{|\vec{r}|^3}
> $$
> In our integral we have $\frac{\hat{r}}{|\vec{r}|^2}$, so we can substitute this new term in,
> $$
> \vec{F}=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L\frac{dx}{|\vec{r}|^2}\hat{r} \to \vec{F}=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L \frac{\vec{r}}{|\vec{r}|^3} dx
> $$
> Then our integral becomes,
> $$
> \vec{F}=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L \frac{\langle x_P-x, y_P\rangle}{((x_P-x)^2+y_P^2)^{\frac{3}{2}}} dx
> $$
> Now we must recognize that this is a vector integral, so we can separate it into its components, that is to say we have $\vec{F}=\langle F_x, F_y \rangle$. In that way,
> $$
> F_x=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L\frac{x_P-x}{((x_P-x)^2+y_P^2)^{\frac{3}{2}}}dx \\ \\
> F_y=\frac{q\>\lambda}{4\pi\epsilon}\int_0^L\frac{y_P}{((x_P-x)^2+y_P^2)^{\frac{3}{2}}}dx
> $$
> We should note that in the $F_y$ integral, we still integrate with respect to $x$, so we can draw out $y_P$ (not to mention that $y_P$ is constant anyway), giving us
> $$
> F_y=\frac{q\>\lambda\>y_P}{4\pi\epsilon}\int_0^L\frac{1}{((x_P-x)^2+y_P^2)^{\frac{3}{2}}}dx
> $$
> Now we can perform $u$-substitution,
> $$
> u=x_P-x \\ \\
> du=-dx \\ \\
> \text{when} \> x=0, \> u=x_P \\ \\
> \text{when} \> x=L, \> u=x_P-L
> $$
> Now in our integrals we have,
> $$
> F_x=-\frac{q\>\lambda}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{u}{(u^2+y_P^2)^{\frac{3}{2}}}du \\ \\
> F_y=-\frac{q\>\lambda\>y_P}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{1}{(u^2+y_P^2)^{\frac{3}{2}}}du
> $$
> Now we can perform a $w$-substitution on $F_x$, with,
> $$
> w=u^2+y_P^2 \\ \\
> dw=2u\>du \\ \\
> \to F_x=-\frac{q\>\lambda}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{u}{w^{\frac{3}{2}}}du=-\frac{q\>\lambda}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{u}{2u\>w^{\frac{3}{2}}}dw \\ \\
> \to F_x=-\frac{q\>\lambda}{8\pi\epsilon}\int_{x_P}^{x_P-L}\frac{1}{\>w^{\frac{3}{2}}}dw
> $$
> This integral is simple, and the answer is,
> $$
> F_x=-\frac{q\>\lambda}{8\pi\epsilon}(-\frac{2}{\sqrt{u^2+y_P^2}})\Big|_{x_P}^{x_P-L}=\frac{q\>\lambda}{4\pi\epsilon}(\frac{1}{\sqrt{(x_P-L)^2+y_P^2}}-\frac{1}{\sqrt{x_P^2+y_P^2}})
> $$
> Now we have the $x$-component of the final force $\vec{F}$. To find the $y$-component, we must resume with the integral for $F_y$. For this integral we can use a trig substitution,
> $$
> u=y_P\>\tan\theta \\ \\
> du=y_P\>\sec^2\theta \>d\theta \\ \\
> (u^2+y_P^2)^{\frac{3}{2}}=y_P^3\>\sec^3\theta
> $$
> The integral becomes,
> $$
> F_y=-\frac{q\>\lambda\>y_P}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{1}{(u^2+y_P^2)^{\frac{3}{2}}}du = -\frac{q\>\lambda\>y_P}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{y_P\>\sec^2\theta}{y_P^3\>\sec^3\theta}d\theta=-\frac{q\>\lambda\>y_P}{4\pi\epsilon}\int_{x_P}^{x_P-L}\frac{1}{y_P^2\>\sec\theta}d\theta \\ \\
> \to F_y=-\frac{q\>\lambda}{4\pi\epsilon\>y_P}\int_{x_P}^{x_P-L}\frac{1}{\sec\theta}d\theta=-\frac{q\>\lambda}{4\pi\epsilon\>y_P}\int_{x_P}^{x_P-L}\cos\theta\>d\theta
> $$
> Note that the limits here remain in terms of $u$, because we are going to undo the $u$-sub before evaluating. This integral is also common, and the answer is known,
> $$
> F_y=-\frac{q\>\lambda}{4\pi\epsilon\>y_P}(\frac{u}{\sqrt{u^2+y_P^2}})\bigg|_{x_P}^{x_P-L}
> $$
> So we have it that,
> $$
> F_y=\frac{q\>\lambda}{4\pi\epsilon\>y_P}(\frac{x_P}{\sqrt{x_P^2+y_P^2}}-\frac{x_P-L}{\sqrt{(x_P-L)^2+y_P^2}})
> $$

Finally, our force vector for the Coulomb force exerted by the rod onto the test charge at point $P$ is,
$$
\vec{F}=\langle F_x, F_y \rangle=\langle \frac{q\>\lambda}{4\pi\epsilon}(\frac{1}{\sqrt{(x_P-L)^2+y_P^2}}-\frac{1}{\sqrt{x_P^2+y_P^2}}), \frac{q\>\lambda}{4\pi\epsilon\>y_P}(\frac{x_P}{\sqrt{x_P^2+y_P^2}}-\frac{x_P-L}{\sqrt{(x_P-L)^2+y_P^2}}) \rangle
$$